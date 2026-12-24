import { isLiveMind, markLooked as markLookedEntries, markSpoken as markSpokenEntries, markSpokenById as markSpokenByIdEntries, markUsed, mergeMind, promoteMind, pruneMind, settleMind, } from '../memory/mind.js';
import { mindSalience } from '../memory/mind_salience.js';
import { applyMindMove } from '../memory/mind_evolve.js';
import { liveClusters, validCounter } from '../memory/mind_stage.js';
import { selectSeeds, selectThought, } from './mind_lifecycle.js';
export function createMindService(deps) {
    const now = deps.now ?? (() => new Date());
    const random = deps.random ?? Math.random;
    let entries = deps.mind.all();
    let lastDistractedId;
    const persist = (next) => {
        entries = next;
        deps.mind.save(next);
    };
    const iso = () => now().toISOString();
    return {
        all: () => entries,
        capture(input, basedOn, sourceId) {
            try {
                if (input.kind === 'imagine' && deps.canImagine?.() === false)
                    return undefined;
                const why = (input.why ?? '').trim();
                const kind = input.kind === 'imagine'
                    ? 'imagine'
                    : input.kind === 'thread' && why !== ''
                        ? 'thread'
                        : 'thought';
                const text = input.text.trim().slice(0, 120);
                const merged = mergeMind(entries, { ...input, kind, why }, basedOn, iso(), sourceId);
                const consumed = kind === 'imagine' && sourceId !== undefined && merged.some((entry) => entry.kind === 'imagine' && entry.text === text);
                const next = consumed ? markUsed(merged, sourceId, iso()) : merged;
                const pruned = pruneMind(next, now().getTime());
                persist(pruned);
                return pruned.find((entry) => entry.kind === kind && entry.text === text)?.id;
            }
            catch {
                return undefined;
            }
        },
        topThread() {
            const at = now().getTime();
            const view = selectThought(entries, at, {
                random,
                ...(lastDistractedId === undefined ? {} : { lastDistractedId }),
            });
            if (view === undefined)
                return undefined;
            const next = markUsed(entries, view.id, iso());
            persist(next);
            if (view.distraction)
                lastDistractedId = view.id;
            return view;
        },
        imagineSeeds(offset = 0) {
            const seeds = selectSeeds(entries, now().getTime(), random, offset);
            if (seeds === undefined)
                return undefined;
            return { a: { id: seeds.a.id, text: seeds.a.text }, ...(seeds.b === undefined ? {} : { b: { id: seeds.b.id, text: seeds.b.text } }) };
        },
        evolve(clusterHeadId, move) {
            try {
                const outcome = applyMindMove(entries, clusterHeadId, move, iso());
                if (outcome.rejected === 'stale')
                    return { ok: false, code: 'stale' };
                if (outcome.rejected !== undefined)
                    return { ok: false, code: 'rejected', reason: outcome.rejected };
                if (outcome.entries !== entries)
                    persist(outcome.entries);
                return { ok: true, applied: outcome.applied, ...(outcome.id === undefined ? {} : { id: outcome.id }) };
            }
            catch {
                return { ok: false, code: 'rejected', reason: 'write-failed' };
            }
        },
        threadQuestions(limit = 3) {
            const out = [];
            for (const cluster of liveClusters(entries)) {
                if (cluster.kinds.some((kind) => kind !== 'thought' && kind !== 'thread'))
                    continue;
                if (!cluster.kinds.includes('thread'))
                    continue;
                const thread = cluster.entries.find((entry) => entry.kind === 'thread');
                if (thread === undefined)
                    continue;
                for (const question of thread.openQuestions ?? []) {
                    out.push({ headId: cluster.headId, text: thread.text, question, since: thread.firstAt });
                    if (out.length >= limit)
                        return out;
                }
            }
            return out;
        },
        rememberEvidence(input) {
            try {
                const text = input.text.trim().slice(0, 120);
                if (text === '')
                    return undefined;
                const counter = validCounter(input.counter);
                const merged = mergeMind(entries, {
                    kind: 'thought',
                    text,
                    why: input.why.trim().slice(0, 80),
                    weight: 4,
                    evidenceKey: input.knowledgeId,
                    ...(counter === undefined ? {} : { counter }),
                }, [input.knowledgeId], iso(), input.headId, { attachOnly: true });
                persist(merged);
                return merged.find((entry) => entry.kind === 'thought' && entry.text === text)?.id;
            }
            catch {
                return undefined;
            }
        },
        attachCounter(headId, counter) {
            try {
                const text = validCounter(counter);
                if (text === undefined)
                    return false;
                const cluster = liveClusters(entries).find((item) => item.headId === headId);
                if (cluster === undefined)
                    return false;
                if (cluster.kinds.some((kind) => kind !== 'thought' && kind !== 'thread'))
                    return false;
                const target = cluster.entries[cluster.entries.length - 1];
                if (target === undefined)
                    return false;
                persist(entries.map((entry) => (entry.id === target.id ? { ...entry, counter: text } : entry)));
                return true;
            }
            catch {
                return false;
            }
        },
        rememberWake(entry) {
            try {
                const next = mergeMind(entries, { kind: 'thought', text: entry.text, why: entry.why, weight: entry.weight ?? 3 }, entry.basedOn ?? [], iso());
                persist(pruneMind(next, now().getTime()));
            }
            catch {
            }
        },
        markSpoken(messages) {
            try {
                const next = markSpokenEntries(entries, messages, iso());
                if (next !== entries)
                    persist(next);
            }
            catch {
            }
        },
        settle(texts) {
            const before = entries;
            try {
                const next = settleMind(entries, texts, iso());
                if (next === before)
                    return 0;
                persist(next);
                let count = 0;
                for (let index = 0; index < next.length; index += 1) {
                    if (next[index]?.settledAt !== undefined && before[index]?.settledAt === undefined)
                        count += 1;
                }
                return count;
            }
            catch {
                return 0;
            }
        },
        promote(text) {
            const target = (text ?? '').trim();
            if (target === '')
                return undefined;
            try {
                const next = promoteMind(entries, target, iso());
                if (next === entries)
                    return undefined;
                persist(next);
                const promoted = next.find((entry) => entry.text === target);
                return promoted === undefined ? undefined : { id: promoted.id, kind: promoted.kind };
            }
            catch {
                return undefined;
            }
        },
        markSpokenById(id) {
            try {
                const next = markSpokenByIdEntries(entries, id, iso());
                if (next !== entries)
                    persist(next);
            }
            catch {
            }
        },
        markLooked(ids) {
            try {
                const next = markLookedEntries(entries, ids, iso());
                if (next !== entries)
                    persist(next);
            }
            catch {
            }
        },
        snapshot() {
            const at = now().getTime();
            return [...entries]
                .sort((left, right) => {
                const leftLive = isLiveMind(left) ? 0 : 1;
                const rightLive = isLiveMind(right) ? 0 : 1;
                return leftLive - rightLive || right.lastAt.localeCompare(left.lastAt);
            })
                .map((entry) => {
                const salience = mindSalience(entry, at);
                const heat = entry.supersededBy !== undefined || entry.settledAt !== undefined
                    ? 'cold'
                    : salience >= 0.7
                        ? 'hot'
                        : salience >= 0.5
                            ? 'warm'
                            : 'cold';
                return {
                    id: entry.id,
                    kind: entry.kind,
                    text: entry.text,
                    heat,
                    hits: entry.hits,
                    lastAt: entry.lastAt,
                    firstAt: entry.firstAt,
                    why: entry.why,
                    ...(entry.supersededBy === undefined ? {} : { supersededBy: entry.supersededBy }),
                    ...(entry.settledAt === undefined ? {} : { settled: true }),
                    ...(entry.clusterId === undefined ? {} : { clusterId: entry.clusterId }),
                    ...(entry.derivedFrom === undefined ? {} : { derivedFrom: entry.derivedFrom }),
                    ...(entry.usedAt === undefined ? {} : { usedAt: entry.usedAt }),
                };
            });
        },
    };
}
