import { AUTO_SEARCH_MODE } from '../core/search_mode.js';
import { scopeKind } from '../core/scope.js';
import { createEmbedder } from '../memory/vector/embedder.js';
import { asChatTail, chatEntry, scopeEntries } from '../memory/vector/entries.js';
import { createChunkStore } from '../memory/db/chunk_store.js';
import { recordRevOf, recordRevOutside } from '../memory/db/records_rev.js';
import { OWNED_KINDS } from '../memory/record_kinds.js';
import { clearScopeState, readScopeState, scopeNeedsSync, writeScopeState, } from '../memory/vector/scope_state.js';
import { createVectorEngine, } from '../memory/vector/index.js';
import { createVectorStore, VECTOR_SCOPES, } from '../memory/vector/store.js';
import { createVectorOutbox } from '../memory/vector/outbox.js';
import { SELF_KEYS } from '../memory/lookup_self.js';
import { createRecallStore } from '../memory/recall_store.js';
import { createLookup } from '../memory/lookup.js';
import { createFactLabelStore } from '../memory/fact_labels.js';
import { retrievalTraceLine } from '../memory/retrieval_trace.js';
import { autoRecallDepsOf, createAutoRecall } from './auto_recall.js';
import { objectRecallWiring } from './object_recall_wiring.js';
import { ownWordReport } from '../memory/own_words.js';
import { scheduleInitialSync } from './search_bootstrap.js';
import { defaultVectorSource, readVectorSource, resolveVectorSource, runtimeKeyOf, writeVectorSource, } from '../memory/vector/source.js';
import { modelDir, modelStateDir } from '../memory/model_paths.js';
import { createSourceResolver, embedderForSource, listVectorSourceRows } from './vector_source_assembly.js';
import { createLookupPackWiring } from './lookup_pack_wiring.js';
export function setupSearch(deps) {
    const indexHandle = deps.indexDb ?? deps.db;
    const vectorStore = createVectorStore(indexHandle);
    const chunks = indexHandle === undefined ? undefined : createChunkStore(indexHandle);
    const recallStore = createRecallStore(deps.ledger);
    const stateDir = deps.stateDir ?? modelStateDir();
    const releasedRoot = deps.modelRoot ?? modelDir();
    const fetchImpl = deps.fetchImpl ?? fetch;
    const resolver = createSourceResolver(stateDir, releasedRoot);
    const embedderOf = (point) => embedderForSource(point, { stateDir, releasedRoot, fetchImpl });
    const boot = readVectorSource(stateDir);
    const initialResolve = boot === undefined ? undefined : resolveVectorSource(boot.sourceId, resolver);
    let active = initialResolve?.ok === true ? initialResolve.point : defaultVectorSource(resolver);
    const runtimeKey = () => (active === undefined ? '' : runtimeKeyOf(active));
    let embedder = active === undefined
        ? createEmbedder({ dir: releasedRoot })
        : embedderOf(active);
    let engine = createVectorEngine(embedder, vectorStore, runtimeKey());
    let outbox = indexHandle === undefined || chunks === undefined ? undefined : createVectorOutbox(indexHandle, embedder, vectorStore, chunks, runtimeKey());
    let building;
    let lastSyncMs;
    let lastSyncError;
    let pruning;
    let lastPruneError;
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
        ...(deps.db === undefined ? {} : { factLabels: createFactLabelStore(deps.db) }),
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
            lastSyncError = undefined;
            try {
                const handle = indexHandle;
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
                    let meta = vectorStore.metaOf?.(scope);
                    if (meta !== undefined && meta.model !== runtimeKey() && active !== undefined) {
                        vectorStore.reattach?.(scope, runtimeKey(), active.dim);
                        meta = vectorStore.metaOf?.(scope);
                    }
                    const intact = meta !== undefined && meta.model === runtimeKey() && meta.points === meta.rows;
                    if (!scopeNeedsSync({ intact, rev, state }))
                        continue;
                    if (intact && plan.append === true && state !== undefined && rev !== undefined) {
                        const done = await appendChat(state);
                        if (done !== undefined) {
                            writeScopeState(handle, scope, {
                                seenRev: rev,
                                tailRid: done.tailRid,
                                points: vectorStore.metaOf?.(scope)?.points ?? state.points + done.rows,
                            });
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
                for (const scope of VECTOR_SCOPES) {
                    if (scope === 'chunk')
                        continue;
                    vectorStore.read(scope);
                }
                if (outbox !== undefined) {
                    if (reforce)
                        vectorStore.clear('chunk');
                    if (vectorStore.chunkReady?.(runtimeKey()) !== true) {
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
            catch (error) {
                lastSyncError = error instanceof Error ? error.message : String(error);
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
        status: () => ({
            mode: AUTO_SEARCH_MODE,
            model: embedder.status(),
            indexes: engine.stats(),
            ...(objectRecall.objectHealth === undefined ? {} : { object: objectRecall.objectHealth.view() }),
            ...(building === undefined ? {} : { building }),
            ...(lastSyncMs === undefined ? {} : { lastSyncMs }),
            ...(lastSyncError === undefined ? {} : { syncError: lastSyncError }),
            ...(pruning === undefined ? {} : { pruning }),
            ...(lastPruneError === undefined ? {} : { pruneError: lastPruneError }),
            ...(outbox === undefined ? {} : { queue: outbox.status() }),
            ...(active === undefined ? {} : {
                source: { sourceId: active.sourceId, runtimeKey: runtimeKey(), provider: active.provider, dim: active.dim },
            }),
        }),
        warmup: () => embedder.warmup(),
        async reloadModel() {
            if (active === undefined)
                return embedder.warmup();
            if (running !== undefined)
                await running;
            await embedder.dispose();
            embedder = embedderOf(active);
            engine = createVectorEngine(embedder, vectorStore, runtimeKey());
            outbox = indexHandle === undefined || chunks === undefined
                ? undefined
                : createVectorOutbox(indexHandle, embedder, vectorStore, chunks, runtimeKey());
            return embedder.warmup();
        },
        activeSourceId: () => active?.sourceId ?? '',
        listSources: () => listVectorSourceRows(stateDir, resolver),
        async selectSource(sourceId, opts) {
            const resolved = resolveVectorSource(sourceId, resolver);
            if (!resolved.ok)
                return { ok: false, error: resolved.reason };
            const point = resolved.point;
            const key = runtimeKeyOf(point);
            if (point.provider === 'api') {
                const everApi = VECTOR_SCOPES.some((scope) => (vectorStore.metaOf?.(scope)?.model.startsWith('api:') ?? false));
                const wasApi = active?.provider === 'api';
                if (!everApi && !wasApi && opts.confirmExternal !== true) {
                    return { ok: false, error: 'confirm-external' };
                }
            }
            if (running !== undefined)
                await running;
            if (active !== undefined && runtimeKeyOf(active) === key) {
                return { ok: true, switched: false, rebuilt: false };
            }
            let needsRebuild = false;
            for (const scope of VECTOR_SCOPES) {
                const meta = vectorStore.metaOf?.(scope);
                if (meta === undefined || meta.model === key)
                    continue;
                const revived = vectorStore.reattach?.(scope, key, point.dim) ?? false;
                if (!revived)
                    needsRebuild = true;
            }
            if (needsRebuild && opts.confirmRebuild !== true) {
                return { ok: false, error: 'index-rebuild-required' };
            }
            const previous = active;
            await embedder.dispose();
            active = point;
            writeVectorSource(stateDir, point.sourceId);
            embedder = embedderOf(point);
            engine = createVectorEngine(embedder, vectorStore, key);
            outbox = indexHandle === undefined || chunks === undefined
                ? undefined
                : createVectorOutbox(indexHandle, embedder, vectorStore, chunks, key);
            const warmed = await embedder.warmup();
            if (warmed.state === 'error') {
                await embedder.dispose();
                active = previous;
                if (previous !== undefined) {
                    writeVectorSource(stateDir, previous.sourceId);
                    embedder = embedderOf(previous);
                    engine = createVectorEngine(embedder, vectorStore, runtimeKeyOf(previous));
                    outbox = indexHandle === undefined || chunks === undefined
                        ? undefined
                        : createVectorOutbox(indexHandle, embedder, vectorStore, chunks, runtimeKeyOf(previous));
                    await embedder.warmup();
                }
                return { ok: false, error: `来源加载失败：${warmed.reason ?? '未知原因'}` };
            }
            void sync(false);
            return { ok: true, switched: true, rebuilt: needsRebuild };
        },
        async pruneOldIndexes() {
            if (pruning === true) {
                return { ok: false, removed: 0, scopes: [], error: '上一轮清理还没结束，等它跑完' };
            }
            if (running !== undefined || building !== undefined) {
                return { ok: false, removed: 0, scopes: [], error: '正在对齐索引，完成后再删旧代' };
            }
            pruning = true;
            const key = runtimeKey();
            const yieldNow = () => new Promise((resolve) => setImmediate(resolve));
            const scopes = [];
            try {
                for (const scope of VECTOR_SCOPES) {
                    try {
                        const outcome = (await vectorStore.pruneOldBatched?.(scope, key, yieldNow)) ?? { removed: 0 };
                        scopes.push({ scope, ...outcome });
                    }
                    catch (error) {
                        scopes.push({ scope, removed: 0, error: error instanceof Error ? error.message : String(error) });
                    }
                    await yieldNow();
                }
                const failed = scopes.filter((row) => row.error !== undefined);
                const removed = scopes.reduce((sum, row) => sum + row.removed, 0);
                lastPruneError = failed.length === 0
                    ? undefined
                    : `${failed.length} 个域没删干净：${failed.map((row) => `${row.scope}（${row.error}）`).join('；')}`;
                return lastPruneError === undefined
                    ? { ok: true, removed, scopes }
                    : { ok: false, removed, scopes, error: lastPruneError };
            }
            finally {
                pruning = undefined;
            }
        },
        dispose: async () => { cancelInitialSync?.(); await embedder.dispose(); },
        chunkPending: () => outbox?.status().pending ?? 0,
        async drainChunk(limit = 200) {
            if (outbox === undefined || running !== undefined)
                return undefined;
            return outbox.drain(limit);
        },
    };
    const recall = createAutoRecall({
        lookup, store: recallStore,
        vectorize: (request) => vectors.vectorize(request), ready: () => embedder.status().state === 'ready',
        ...autoRecallDepsOf(deps),
        ...objectRecall,
    });
    const ownWords = (text, personId) => deps.lookup.records === undefined ? { words: [], unspoken: 0 } : ownWordReport(deps.lookup.records, text, personId);
    const { lookupPack, lookupMax, recallUsage } = createLookupPackWiring({
        lookup,
        embedder: () => embedder,
        story: autoRecallDepsOf(deps),
        recallStore,
        ...(deps.evidenceMax === undefined ? {} : { evidenceMax: deps.evidenceMax }),
    });
    cancelInitialSync = scheduleInitialSync(vectors);
    return { lookup, guestLookup, vectors, recall, recallUsage, ownWords, lookupPack, lookupMax };
}
