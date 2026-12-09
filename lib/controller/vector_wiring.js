import { AUTO_SEARCH_MODE } from '../core/search_mode.js';
import { activateRetiredModel } from './vector_retired.js';
import { scopeKind } from '../core/scope.js';
import { createEmbedder } from '../memory/vector/embedder.js';
import { asChatTail, chatEntry, scopeEntries } from '../memory/vector/entries.js';
import { createChunkStore } from '../memory/db/chunk_store.js';
import { recordRevOf, recordRevOutside } from '../memory/db/records_rev.js';
import { OWNED_KINDS } from '../memory/record_kinds.js';
import { clearScopeState, readScopeState, scopeNeedsSync, writeScopeState, } from '../memory/vector/scope_state.js';
import { createVectorEngine, VECTOR_MODEL, } from '../memory/vector/index.js';
import { createVectorStore, VECTOR_SCOPES } from '../memory/vector/store.js';
import { createVectorOutbox } from '../memory/vector/outbox.js';
import { SELF_KEYS } from '../memory/lookup_self.js';
import { createRecallStore } from '../memory/recall_store.js';
import { createLookup } from '../memory/lookup.js';
import { retrievalTraceLine } from '../memory/retrieval_trace.js';
import { autoRecallDepsOf, createAutoRecall } from './auto_recall.js';
import { objectRecallWiring } from './object_recall_wiring.js';
import { ownWordReport } from '../memory/own_words.js';
import { scheduleInitialSync } from './search_bootstrap.js';
export function setupSearch(deps) {
    const vectorStore = createVectorStore(deps.db);
    const chunks = deps.db === undefined ? undefined : createChunkStore(deps.db);
    const recallStore = createRecallStore(deps.ledger);
    let embedder = createEmbedder();
    let engine = createVectorEngine(embedder, vectorStore);
    let outbox = deps.db === undefined || chunks === undefined ? undefined : createVectorOutbox(deps.db, embedder, vectorStore, chunks);
    let building;
    let lastSyncMs;
    let running;
    const sources = {
        chat: () => deps.lookup.chat.all(),
        chunk: () => chunks?.all() ?? [],
        events: () => deps.lookup.events(),
        mind: () => deps.lookup.mind?.() ?? [],
        subjective: () => {
            const current = deps.lookup.subjective.current();
            return SELF_KEYS.flatMap((key) => {
                const row = current[key];
                return row === undefined ? [] : [row];
            });
        },
        file: () => deps.lookup.files?.() ?? [],
        records: () => deps.lookup.records?.vectorRows?.() ?? [],
        learn: () => deps.lookup.knowledge?.() ?? [],
    };
    const lookup = createLookup({
        ...deps.lookup,
        ...(chunks === undefined ? {} : { chunks }),
        pointers: () => recallStore.pointers(),
        mode: () => AUTO_SEARCH_MODE,
        ...(deps.vectorQuota === undefined ? {} : { vectorQuota: deps.vectorQuota }),
        vectors: (scope) => vectorStore.read(scope),
        searchVectors: (scope, vector, labels, limit) => vectorStore.searchLabels(scope, vector, labels, limit),
        indexBuiltAt: (scope) => vectorStore.stat(scope).builtAt,
        ...(deps.debug === undefined ? {} : {
            onTrace: (trace) => deps.debug.write({
                at: trace.at,
                kind: 'recall',
                name: trace.scope,
                detail: retrievalTraceLine(trace),
                recalled: trace.selected.length,
                recallTrace: trace,
            }),
        }),
    });
    const guestKinds = ['chat', 'events', 'person', 'records'];
    const publicKinds = ['chat', 'events', 'records'];
    const people = deps.people;
    const guest = deps.guest ?? (people === undefined ? undefined : {
        events: (scope) => people.log.all(scope),
        person: (scope) => people.cardFor(scope),
    });
    const guestPlanes = new Map();
    const guestPlaneFor = (scope) => {
        const cached = guestPlanes.get(scope);
        if (cached !== undefined)
            return cached;
        const eventSource = Object.assign(() => guest?.events(scope) ?? [], {
            repeatCounts: (ids) => deps.lookup.events.repeatCounts?.(ids) ?? new Map(),
            byIds: (ids) => deps.lookup.events.byIds?.(ids) ?? new Map(),
        });
        const plane = createLookup({
            chat: { all: () => [] },
            ...(chunks === undefined ? {} : { chunks }),
            events: eventSource,
            ...(guest === undefined ? {} : { person: () => guest.person(scope) }),
            ...(deps.lookup.records === undefined ? {} : { records: deps.lookup.records }),
            subjective: { current: () => ({}) },
            mode: () => AUTO_SEARCH_MODE,
            vectors: (scope) => vectorStore.read(scope),
        });
        guestPlanes.set(scope, plane);
        return plane;
    };
    const guestKindsOf = (request, audience) => {
        const allowed = audience === 'guest' ? guestKinds : publicKinds;
        const pick = (kind) => allowed.includes(kind);
        if (request.kinds !== undefined)
            return request.kinds.filter(pick);
        if (request.scope !== undefined && request.scope !== 'all') {
            return pick(request.scope) ? [request.scope] : [];
        }
        return [...allowed];
    };
    const guestLookup = (request) => {
        const sourceScope = request.sourceScope;
        if (sourceScope === undefined || scopeKind(sourceScope) === 'owner')
            return [];
        const audience = scopeKind(sourceScope) === 'person' ? 'guest' : 'public';
        const kinds = guestKindsOf(request, audience);
        if (kinds.length === 0)
            return [];
        return guestPlaneFor(sourceScope)({ ...request, kinds, audience });
    };
    const plans = {
        chat: { kinds: ['chat'], append: true },
        events: { kinds: ['event'] },
        mind: {},
        subjective: { kinds: ['subjective'] },
        file: { kinds: ['file'] },
        learn: { kinds: ['learn'] },
        records: { outsideOwned: true },
    };
    const revOf = (plan) => {
        const db = deps.db?.db;
        if (db === undefined)
            return undefined;
        if (plan.outsideOwned === true)
            return recordRevOutside(db, [...OWNED_KINDS]);
        if (plan.kinds === undefined)
            return undefined;
        return recordRevOf(db, plan.kinds);
    };
    const CHAT_TAIL = 1000;
    const appendChat = async (state) => {
        const chat = asChatTail(deps.lookup.chat);
        if (chat === undefined)
            return undefined;
        let tailRid = state.tailRid;
        let rows = 0;
        for (let guard = 0; guard < 64; guard += 1) {
            const batch = chat.sinceRid(tailRid, CHAT_TAIL);
            if (batch.length === 0)
                break;
            const appended = await engine.append('chat', batch.map((row) => chatEntry(row.entry)), (progress) => {
                building = progress;
            });
            if (appended === undefined)
                return undefined;
            rows += appended;
            tailRid = batch[batch.length - 1]?.rid ?? tailRid;
            if (batch.length < CHAT_TAIL)
                break;
        }
        if (rows === 0)
            return undefined;
        return { rows, tailRid };
    };
    async function sync(reforce = false) {
        if (running !== undefined)
            return running;
        running = (async () => {
            const startedAt = Date.now();
            try {
                const handle = deps.db;
                if (handle === undefined)
                    return;
                const model = await embedder.warmup();
                if (model.state !== 'ready')
                    return;
                for (const scope of VECTOR_SCOPES) {
                    if (scope === 'chunk')
                        continue;
                    const plan = plans[scope] ?? {};
                    const rev = revOf(plan);
                    if (reforce) {
                        vectorStore.clear(scope);
                        clearScopeState(handle, scope);
                    }
                    const state = readScopeState(handle, scope);
                    const meta = vectorStore.metaOf?.(scope);
                    const intact = meta !== undefined &&
                        meta.model === VECTOR_MODEL &&
                        meta.points === meta.rows &&
                        state !== undefined &&
                        state.points === meta.points;
                    if (!scopeNeedsSync({ intact, rev, state }))
                        continue;
                    if (intact && plan.append === true && state !== undefined && rev !== undefined) {
                        const done = await appendChat(state);
                        if (done !== undefined) {
                            writeScopeState(handle, scope, { seenRev: rev, tailRid: done.tailRid, points: state.points + done.rows });
                            continue;
                        }
                    }
                    await engine.sync(scope, scopeEntries(scope, sources), (progress) => {
                        building = progress;
                    });
                    writeScopeState(handle, scope, {
                        seenRev: rev ?? 0,
                        tailRid: scope === 'chat' ? (asChatTail(deps.lookup.chat)?.maxRid() ?? 0) : 0,
                        points: vectorStore.metaOf?.(scope)?.points ?? 0,
                    });
                }
                if (outbox !== undefined) {
                    if (reforce)
                        vectorStore.clear('chunk');
                    if (vectorStore.chunkReady?.(VECTOR_MODEL) !== true) {
                        const chunkMeta = vectorStore.metaOf?.('chunk');
                        if (chunkMeta === undefined || chunkMeta.model === VECTOR_MODEL)
                            vectorStore.clear('chunk');
                        outbox.seedAll();
                    }
                    const total = chunks?.count() ?? 0;
                    while (true) {
                        const queue = outbox.status();
                        building = { scope: 'chunk', done: Math.max(0, total - queue.pending), total, reused: 0 };
                        const result = await outbox.drain(200);
                        building = {
                            scope: 'chunk',
                            done: Math.max(0, total - result.pending),
                            total,
                            reused: 0,
                        };
                        if (result.pending === 0 || result.processed === 0)
                            break;
                    }
                }
            }
            catch {
            }
            finally {
                building = undefined;
                lastSyncMs = Date.now() - startedAt;
                running = undefined;
            }
        })();
        return running;
    }
    const objectRecall = objectRecallWiring(deps);
    let cancelInitialSync;
    const vectors = {
        mode: () => AUTO_SEARCH_MODE,
        index: (scope) => vectorStore.read(scope),
        async vectorize(request) {
            const query = (request.query ?? '').trim();
            if (query === '')
                return request;
            const vector = await embedder.embed(query);
            return vector === undefined ? request : { ...request, vector };
        },
        sync: () => sync(false),
        rebuild: () => sync(true),
        status: () => {
            const retired = vectorStore.retired();
            return {
                mode: AUTO_SEARCH_MODE,
                model: embedder.status(),
                indexes: engine.stats(),
                ...(objectRecall.objectHealth === undefined ? {} : { object: objectRecall.objectHealth.view() }),
                ...(building === undefined ? {} : { building }),
                ...(lastSyncMs === undefined ? {} : { lastSyncMs }),
                ...(outbox === undefined ? {} : { queue: outbox.status() }),
                ...(retired.length === 0 ? {} : { retired }),
            };
        },
        retired: () => vectorStore.retired(),
        deleteRetired: () => vectorStore.deleteRetired(),
        activateRetired: (model) => activateRetiredModel(vectorStore, model, running),
        warmup: () => embedder.warmup(),
        async reloadModel() {
            if (running !== undefined)
                await running;
            await embedder.dispose();
            embedder = createEmbedder();
            engine = createVectorEngine(embedder, vectorStore);
            outbox = deps.db === undefined || chunks === undefined
                ? undefined
                : createVectorOutbox(deps.db, embedder, vectorStore, chunks);
            return embedder.warmup();
        },
        dispose: async () => { cancelInitialSync?.(); await embedder.dispose(); },
    };
    const recall = createAutoRecall({
        lookup, store: recallStore,
        vectorize: (request) => vectors.vectorize(request), ready: () => embedder.status().state === 'ready',
        ...autoRecallDepsOf(deps),
        ...objectRecall,
    });
    const recallUsage = (surfaced, used) => {
        try {
            recallStore.note(surfaced, used);
        }
        catch {
        }
    };
    const ownWords = (text, personId) => deps.lookup.records === undefined ? { words: [], unspoken: 0 } : ownWordReport(deps.lookup.records, text, personId);
    cancelInitialSync = scheduleInitialSync(vectors);
    return { lookup, guestLookup, vectors, recall, recallUsage, ownWords };
}
