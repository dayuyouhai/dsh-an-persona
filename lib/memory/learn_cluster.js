import { LEARN_MERGE } from '../core/learn_merge.js';
import { VECTOR_DIM } from './vector/embedder.js';
import { learnKey } from './vector/keys.js';
function dimOf(index) {
    return index.meta.dim || VECTOR_DIM;
}
function decode(index, at) {
    const dim = dimOf(index);
    const out = new Float32Array(dim);
    if (index.codes !== undefined && index.scales !== undefined) {
        const offset = at * dim;
        const scale = index.scales[at] ?? 1;
        for (let d = 0; d < dim; d += 1)
            out[d] = (index.codes[offset + d] ?? 0) * scale;
        return out;
    }
    const vectors = index.vectors;
    if (vectors !== undefined) {
        const offset = at * dim;
        for (let d = 0; d < dim; d += 1)
            out[d] = vectors[offset + d] ?? 0;
    }
    return out;
}
function cosine(left, right) {
    let dot = 0;
    let ln = 0;
    let rn = 0;
    for (let d = 0; d < left.length; d += 1) {
        const l = left[d] ?? 0;
        const r = right[d] ?? 0;
        dot += l * r;
        ln += l * l;
        rn += r * r;
    }
    if (ln === 0 || rn === 0)
        return 0;
    return dot / Math.sqrt(ln * rn);
}
function tokensOf(entry) {
    const raw = [entry.title, ...(entry.tags ?? []), entry.content].join(' ').toLowerCase();
    const out = new Set();
    for (const word of raw.match(/[a-z0-9]{2,}/gu) ?? [])
        out.add(word);
    const han = raw.replace(/[^\u4e00-\u9fff]/gu, '');
    for (let i = 0; i < han.length - 1; i += 1)
        out.add(han.slice(i, i + 2));
    return out;
}
function jaccard(left, right) {
    if (left.size === 0 || right.size === 0)
        return 0;
    let hit = 0;
    for (const token of left)
        if (right.has(token))
            hit += 1;
    return hit / (left.size + right.size - hit);
}
function rowsOf(entries, index) {
    const position = new Map();
    index?.meta.keys.forEach((key, at) => position.set(key, at));
    return entries.map((entry) => {
        const at = position.get(learnKey(entry.id));
        const vector = index === undefined || at === undefined ? undefined : decode(index, at);
        return {
            entry,
            ...(vector === undefined ? {} : { vector }),
            ...(vector === undefined ? { tokens: tokensOf(entry) } : {}),
        };
    });
}
function similarity(left, right) {
    if (left.vector !== undefined && right.vector !== undefined)
        return cosine(left.vector, right.vector);
    if (left.tokens !== undefined && right.tokens !== undefined)
        return jaccard(left.tokens, right.tokens);
    return 0;
}
export function clusterKnowledge(entries, index) {
    const rows = rowsOf(entries, index);
    const used = new Set();
    const found = [];
    for (const seed of rows) {
        if (used.has(seed.entry.id))
            continue;
        const threshold = seed.vector === undefined ? 0.45 : LEARN_MERGE.similarity;
        const mates = rows
            .filter((row) => row !== seed && !used.has(row.entry.id))
            .map((row) => ({ row, sim: similarity(seed, row) }))
            .filter((item) => item.sim >= threshold)
            .sort((left, right) => right.sim - left.sim)
            .slice(0, LEARN_MERGE.maxCluster - 1);
        if (mates.length < LEARN_MERGE.minCluster - 1)
            continue;
        const ids = [seed.entry.id, ...mates.map((item) => item.row.entry.id)];
        ids.forEach((id) => used.add(id));
        found.push({ ids, score: mates[mates.length - 1]?.sim ?? 0, min: mates[0]?.sim ?? 0 });
    }
    return found
        .sort((left, right) => right.score - left.score || right.ids.length - left.ids.length)
        .map(({ ids, score }) => ({ ids, score }));
}
