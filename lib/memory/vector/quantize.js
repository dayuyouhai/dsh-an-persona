import { VECTOR_DIM } from './embedder.js';
export const IVF_CLUSTERS = 256;
export const IVF_PROBE = 8;
const CLUSTER_DIMS = 8;
export function bucketOf(vector, offset = 0) {
    let bucket = 0;
    for (let d = 0; d < CLUSTER_DIMS; d += 1) {
        if ((vector[offset + d] ?? 0) >= 0)
            bucket |= 1 << d;
    }
    return bucket;
}
export function labelsForQuery(query) {
    const base = bucketOf(query);
    const weakest = Array.from({ length: CLUSTER_DIMS }, (_, d) => ({
        d,
        value: Math.abs(query[d] ?? 0),
    })).sort((left, right) => left.value - right.value);
    const labels = new Set([base]);
    for (const row of weakest)
        labels.add(base ^ (1 << row.d));
    return Uint8Array.from(labels);
}
export function quantizeMatrix(vectors, count) {
    const codes = new Int8Array(count * VECTOR_DIM);
    const scales = new Float32Array(count);
    const labels = new Uint8Array(count);
    const sums = new Float32Array(IVF_CLUSTERS * VECTOR_DIM);
    const counts = new Uint32Array(IVF_CLUSTERS);
    for (let i = 0; i < count; i += 1) {
        const offset = i * VECTOR_DIM;
        let peak = 0;
        for (let d = 0; d < VECTOR_DIM; d += 1)
            peak = Math.max(peak, Math.abs(vectors[offset + d] ?? 0));
        const scale = peak === 0 ? 1 : peak / 127;
        scales[i] = scale;
        const label = bucketOf(vectors, offset);
        labels[i] = label;
        counts[label] = (counts[label] ?? 0) + 1;
        for (let d = 0; d < VECTOR_DIM; d += 1) {
            const value = vectors[offset + d] ?? 0;
            codes[offset + d] = Math.max(-127, Math.min(127, Math.round(value / scale)));
            sums[label * VECTOR_DIM + d] = (sums[label * VECTOR_DIM + d] ?? 0) + value;
        }
    }
    const centroids = new Float32Array(IVF_CLUSTERS * VECTOR_DIM);
    for (let label = 0; label < IVF_CLUSTERS; label += 1) {
        const n = counts[label] ?? 0;
        if (n === 0)
            continue;
        for (let d = 0; d < VECTOR_DIM; d += 1) {
            centroids[label * VECTOR_DIM + d] = (sums[label * VECTOR_DIM + d] ?? 0) / n;
        }
    }
    const postingsOffsets = new Uint32Array(IVF_CLUSTERS + 1);
    for (let label = 0; label < IVF_CLUSTERS; label += 1) {
        postingsOffsets[label + 1] = (postingsOffsets[label] ?? 0) + (counts[label] ?? 0);
    }
    const cursor = Uint32Array.from(postingsOffsets.subarray(0, IVF_CLUSTERS));
    const postings = new Uint32Array(count);
    for (let i = 0; i < count; i += 1) {
        const label = labels[i] ?? 0;
        postings[cursor[label] ?? 0] = i;
        cursor[label] = (cursor[label] ?? 0) + 1;
    }
    return { codes, scales, labels, centroids, postingsOffsets, postings };
}
export function probeClusters(centroids, query) {
    const chosen = new Set();
    const scored = [];
    for (let label = 0; label < IVF_CLUSTERS; label += 1) {
        let dot = 0;
        const offset = label * VECTOR_DIM;
        for (let d = 0; d < VECTOR_DIM; d += 1)
            dot += (centroids[offset + d] ?? 0) * (query[d] ?? 0);
        scored.push({ label, score: dot });
    }
    scored.sort((left, right) => right.score - left.score);
    for (const row of scored.slice(0, IVF_PROBE))
        chosen.add(row.label);
    return Uint8Array.from(chosen);
}
export function int8Dot(codes, offset, query) {
    let dot = 0;
    for (let d = 0; d < VECTOR_DIM; d += 1)
        dot += (codes[offset + d] ?? 0) * (query[d] ?? 0);
    return dot;
}
export function quantizeRow(values, offset, codes, codeOffset) {
    let peak = 0;
    for (let d = 0; d < VECTOR_DIM; d += 1)
        peak = Math.max(peak, Math.abs(values[offset + d] ?? 0));
    const scale = peak === 0 ? 1 : peak / 127;
    for (let d = 0; d < VECTOR_DIM; d += 1) {
        const value = values[offset + d] ?? 0;
        codes[codeOffset + d] = Math.max(-127, Math.min(127, Math.round(value / scale)));
    }
    return scale;
}
export function bucketOfCodes(codes, offset = 0) {
    let bucket = 0;
    for (let d = 0; d < CLUSTER_DIMS; d += 1) {
        if ((codes[offset + d] ?? 0) >= 0)
            bucket |= 1 << d;
    }
    return bucket;
}
export function indexFromCodes(codes, scales, count) {
    const labels = new Uint8Array(count);
    const sums = new Float32Array(IVF_CLUSTERS * VECTOR_DIM);
    const counts = new Uint32Array(IVF_CLUSTERS);
    for (let i = 0; i < count; i += 1) {
        const offset = i * VECTOR_DIM;
        const label = bucketOfCodes(codes, offset);
        labels[i] = label;
        counts[label] = (counts[label] ?? 0) + 1;
        const scale = scales[i] ?? 1;
        for (let d = 0; d < VECTOR_DIM; d += 1) {
            sums[label * VECTOR_DIM + d] = (sums[label * VECTOR_DIM + d] ?? 0) + (codes[offset + d] ?? 0) * scale;
        }
    }
    const centroids = new Float32Array(IVF_CLUSTERS * VECTOR_DIM);
    for (let label = 0; label < IVF_CLUSTERS; label += 1) {
        const n = counts[label] ?? 0;
        if (n === 0)
            continue;
        for (let d = 0; d < VECTOR_DIM; d += 1)
            centroids[label * VECTOR_DIM + d] = (sums[label * VECTOR_DIM + d] ?? 0) / n;
    }
    const postingsOffsets = new Uint32Array(IVF_CLUSTERS + 1);
    for (let label = 0; label < IVF_CLUSTERS; label += 1) {
        postingsOffsets[label + 1] = (postingsOffsets[label] ?? 0) + (counts[label] ?? 0);
    }
    const cursor = Uint32Array.from(postingsOffsets.subarray(0, IVF_CLUSTERS));
    const postings = new Uint32Array(count);
    for (let i = 0; i < count; i += 1) {
        const label = labels[i] ?? 0;
        postings[cursor[label] ?? 0] = i;
        cursor[label] = (cursor[label] ?? 0) + 1;
    }
    return { codes, scales, labels, centroids, postingsOffsets, postings };
}
