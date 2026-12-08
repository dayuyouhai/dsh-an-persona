import { localTimeAgo } from '../core/time.js';
import { contentHashOf } from './content_hash.js';
import { fuseRanked } from './fusion.js';
import { chunkKey } from './vector/keys.js';
import { createScorer } from './lookup_kernel.js';
import { createIndexScorer, createProbedIndexScorer, baseVectorKey } from './vector/score.js';
import { labelsForQuery } from './vector/quantize.js';
import { tooShortForVector } from './vector/index.js';
const CHUNK_CANDIDATES = 40;
function normalized(text) {
    return text.replace(/\s+/g, '').trim();
}
function hitOf(row, ctx, score) {
    const now = ctx.deps.now?.() ?? Date.now();
    const label = row.kind === 'episode' ? '那一段对话' : '我记得的片段';
    const when = row.at === '' ? '' : `${localTimeAgo(row.at, now)}  `;
    return {
        kind: 'chat',
        id: `chunk:${row.id}`,
        sourceScope: row.scope === '' ? ctx.sourceScope : row.scope,
        personId: row.personId === '' ? ctx.personId : row.personId,
        at: row.at,
        text: `${when}${label}：${row.text}`,
        contentHash: contentHashOf(row.text),
        provenance: 'derived',
        ...(score === undefined ? {} : { score }),
    };
}
export function chunkSupplement(ctx, existing, max) {
    const source = ctx.deps.chunks;
    if (max <= 0 || source === undefined || ctx.query.trim() === '') {
        return { hits: [], candidates: 0, selected: 0 };
    }
    const seen = new Set(existing.map((hit) => normalized(hit.text)));
    const channels = [];
    const scope = ctx.audience === 'owner' ? undefined : ctx.sourceScope;
    if (ctx.mode !== 'vector') {
        const fts = (source.search?.(ctx.query, {
            scope,
            since: ctx.since,
            until: ctx.until,
            limit: CHUNK_CANDIDATES,
        }) ?? []).map((row) => ({ row }));
        if (fts.length > 0)
            channels.push({ name: 'fts', items: fts });
    }
    if (ctx.mode !== 'lexical' && ctx.vector !== undefined && !tooShortForVector(ctx.query)) {
        if (ctx.audience === 'owner' && source.byIds !== undefined && ctx.deps.searchVectors !== undefined) {
            const topLimit = Math.max(CHUNK_CANDIDATES * 3, max * 4);
            const matched = ctx.deps.searchVectors('chunk', ctx.vector, labelsForQuery(ctx.vector), topLimit);
            const byBase = new Map();
            for (const row of matched) {
                if (!row.key.startsWith('ch:'))
                    continue;
                const base = baseVectorKey(row.key);
                const previous = byBase.get(base);
                if (previous === undefined || row.score > previous)
                    byBase.set(base, row.score);
            }
            const top = [...byBase]
                .sort((left, right) => right[1] - left[1])
                .slice(0, topLimit)
                .map(([key, score]) => ({ id: key.slice(3), score }));
            if (top.length > 0) {
                const rows = source.byIds(top.map((row) => row.id), {
                    since: ctx.since,
                    until: ctx.until,
                    limit: top.length,
                });
                const scoreById = new Map(top.map((row) => [row.id, row.score]));
                const vector = [];
                for (const row of rows) {
                    const score = scoreById.get(row.id);
                    if (score === undefined)
                        continue;
                    vector.push({ row, score });
                }
                vector.sort((left, right) => (right.score ?? 0) - (left.score ?? 0));
                if (vector.length > 0)
                    channels.push({ name: 'vector', items: vector });
                return finishChannels(ctx, channels, seen, max);
            }
        }
        const index = ctx.deps.vectors?.('chunk');
        if (index !== undefined) {
            const scoreAt = createIndexScorer(index, ctx.vector);
            const vector = [];
            if (ctx.audience !== 'owner' && source.byScope !== undefined) {
                const scoreOf = createScorer(index, ctx.vector, ctx.query);
                const rows = source.byScope(ctx.sourceScope, { since: ctx.since, until: ctx.until });
                if (scoreOf !== undefined) {
                    for (const row of rows) {
                        if (ctx.since !== undefined && row.at < ctx.since)
                            continue;
                        if (ctx.until !== undefined && row.at > ctx.until)
                            continue;
                        const score = scoreOf(chunkKey(row.id));
                        if (score === undefined)
                            continue;
                        vector.push({ row, score });
                    }
                    vector.sort((left, right) => (right.score ?? 0) - (left.score ?? 0));
                    if (vector.length > 0)
                        channels.push({ name: 'vector', items: vector });
                }
            }
            else if (source.byIds !== undefined) {
                const probed = createProbedIndexScorer(index, ctx.vector);
                const best = new Map();
                const add = (key, score) => {
                    if (key === undefined || score === undefined || !key.startsWith('ch:'))
                        return;
                    const base = baseVectorKey(key);
                    const previous = best.get(base);
                    if (previous === undefined || score > previous)
                        best.set(base, score);
                };
                if (probed !== undefined) {
                    for (const at of probed.positions)
                        add(index.meta.keys[at], probed.scoreAt(at));
                }
                else {
                    for (let at = 0; at < index.meta.keys.length; at += 1) {
                        add(index.meta.keys[at], scoreAt(at));
                    }
                }
                const top = [...best]
                    .sort((left, right) => right[1] - left[1])
                    .slice(0, Math.max(CHUNK_CANDIDATES * 3, max * 4))
                    .map(([key, score]) => ({ id: key.slice(3), score }));
                const rows = source.byIds(top.map((row) => row.id), {
                    since: ctx.since,
                    until: ctx.until,
                    limit: top.length,
                });
                const scoreById = new Map(top.map((row) => [row.id, row.score]));
                for (const row of rows) {
                    const score = scoreById.get(row.id);
                    if (score === undefined)
                        continue;
                    vector.push({ row, score });
                }
                vector.sort((left, right) => (right.score ?? 0) - (left.score ?? 0));
                if (vector.length > 0)
                    channels.push({ name: 'vector', items: vector });
                return finishChannels(ctx, channels, seen, max);
            }
            else {
                const scoreOf = createScorer(index, ctx.vector, ctx.query);
                if (scoreOf !== undefined) {
                    for (const row of source.all()) {
                        if (ctx.audience !== 'owner' && row.scope !== ctx.sourceScope && row.scope !== 'public')
                            continue;
                        if (ctx.since !== undefined && row.at < ctx.since)
                            continue;
                        if (ctx.until !== undefined && row.at > ctx.until)
                            continue;
                        const score = scoreOf(chunkKey(row.id));
                        if (score === undefined)
                            continue;
                        vector.push({ row, score });
                    }
                    vector.sort((left, right) => (right.score ?? 0) - (left.score ?? 0));
                    if (vector.length > 0)
                        channels.push({ name: 'vector', items: vector });
                }
            }
        }
    }
    return finishChannels(ctx, channels, seen, max);
}
export function appendChunks(hits, ctx) {
    const room = ctx.limit - hits.length;
    if (room > 0) {
        const extra = chunkSupplement(ctx, hits, room).hits;
        return extra.length === 0 ? hits : [...hits, ...extra];
    }
    return hits;
}
function finishChannels(ctx, channels, seen, max) {
    const fused = fuseRanked(channels, (candidate) => candidate.row.id, Math.max(max * 2, max + 2));
    const hits = [];
    for (const { item } of fused) {
        const text = normalized(item.row.text);
        if (text === '')
            continue;
        if ([...seen].some((prior) => prior.includes(text) || text.includes(prior)))
            continue;
        seen.add(text);
        hits.push(hitOf(item.row, ctx, item.score));
        if (hits.length >= max)
            break;
    }
    return { hits, candidates: fused.length, selected: hits.length };
}
