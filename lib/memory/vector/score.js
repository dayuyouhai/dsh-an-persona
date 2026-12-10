import { VECTOR_DIM } from './embedder.js';
import { baseKeyOf } from './keys.js';
import { int8Dot, probeClusters } from './quantize.js';
function dimOf(index) {
    return index.meta.dim || VECTOR_DIM;
}
function probeOf(index, needle) {
    if (index.codes === undefined || index.labels === undefined || index.centroids === undefined) {
        return undefined;
    }
    return new Set(Array.from(probeClusters(index.centroids, needle, dimOf(index))));
}
function scoreAt(index, at, needle, probe) {
    const dim = dimOf(index);
    const label = index.labels?.[at];
    if (probe !== undefined && label !== undefined && !probe.has(label))
        return undefined;
    const offset = at * dim;
    if (index.codes !== undefined && index.scales !== undefined) {
        return (index.scales[at] ?? 1) * int8Dot(index.codes, offset, needle, dim);
    }
    const vectors = index.vectors;
    if (vectors === undefined)
        return undefined;
    let dot = 0;
    for (let d = 0; d < dim; d++)
        dot += (vectors[offset + d] ?? 0) * (needle[d] ?? 0);
    return dot;
}
export function baseVectorKey(key) {
    return baseKeyOf(key);
}
export function createIndexScorer(index, needle) {
    const probe = probeOf(index, needle);
    return (at) => scoreAt(index, at, needle, probe);
}
export function createProbedIndexScorer(index, needle) {
    if (index.codes === undefined || index.labels === undefined || index.centroids === undefined ||
        index.postings === undefined || index.postingsOffsets === undefined) {
        return undefined;
    }
    const labels = Array.from(probeClusters(index.centroids, needle, dimOf(index)));
    let total = 0;
    for (const label of labels) {
        const start = index.postingsOffsets[label] ?? 0;
        const end = index.postingsOffsets[label + 1] ?? start;
        total += Math.max(0, end - start);
    }
    const positions = new Uint32Array(total);
    let at = 0;
    for (const label of labels) {
        const start = index.postingsOffsets[label] ?? 0;
        const end = index.postingsOffsets[label + 1] ?? start;
        for (let source = start; source < end; source += 1) {
            const position = index.postings[source];
            if (position === undefined)
                continue;
            positions[at] = position;
            at += 1;
        }
    }
    return {
        positions: at === total ? positions : positions.subarray(0, at),
        scoreAt: (position) => scoreAt(index, position, needle, undefined),
    };
}
export function createKeyScorer(index, needle) {
    const position = new Map();
    index.meta.keys.forEach((key, at) => {
        const base = baseVectorKey(key);
        const list = position.get(base);
        if (list === undefined)
            position.set(base, [at]);
        else
            list.push(at);
    });
    const probe = probeOf(index, needle);
    return (key) => {
        const positions = position.get(baseVectorKey(key));
        if (positions === undefined)
            return undefined;
        let best;
        for (const at of positions) {
            const score = scoreAt(index, at, needle, probe);
            if (score !== undefined && (best === undefined || score > best))
                best = score;
        }
        return best;
    };
}
export function topVectorKeys(index, vector, take, allow) {
    const scorer = createIndexScorer(index, vector);
    const keys = index.meta.keys;
    const scored = [];
    for (let at = 0; at < keys.length; at += 1) {
        const key = keys[at];
        if (key !== undefined && allow !== undefined && !allow(key))
            continue;
        const score = key === undefined ? undefined : scorer(at);
        if (key === undefined || score === undefined)
            continue;
        scored.push({ key, score });
    }
    scored.sort((left, right) => right.score - left.score);
    return scored.slice(0, Math.max(0, take));
}
