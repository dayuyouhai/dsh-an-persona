import { VECTOR_DIM } from './embedder.js';
import { contentHash, VECTOR_SCOPES } from './store.js';
import { baseVectorKey, createIndexScorer } from './score.js';
import { quantizeRow } from './quantize.js';
const SLICE_MS = 15;
const MAX_EMBED_CHARS = 400;
export function embeddingTextOf(text) {
    return text.slice(0, MAX_EMBED_CHARS);
}
const SEGMENT_OVERLAP = 80;
export function embeddingSegmentsOf(text) {
    if (text.trim() === '')
        return [];
    if (text.length <= MAX_EMBED_CHARS)
        return [text];
    const clean = text.trim();
    const parts = [];
    let start = 0;
    while (start < clean.length) {
        const end = Math.min(start + MAX_EMBED_CHARS, clean.length);
        parts.push(clean.slice(start, end));
        if (end === clean.length)
            break;
        start = end - SEGMENT_OVERLAP;
    }
    return parts;
}
export { baseVectorKey } from './score.js';
export function createVectorEngine(embedder, store, runtimeKey) {
    const activeDim = () => embedder.status().dim || VECTOR_DIM;
    const activeKey = () => runtimeKey;
    async function sync(scope, entries, onProgress) {
        const dim = activeDim();
        const usable = entries.filter((entry) => entry.text.trim() !== '');
        if (usable.length === 0)
            return 0;
        const expanded = usable.flatMap((entry) => {
            const parts = embeddingSegmentsOf(entry.text);
            return parts.map((text, index) => ({
                key: parts.length === 1 ? entry.key : `${entry.key}#p${index}`,
                text,
            }));
        });
        const previous = store.read(scope);
        const sparse = previous === undefined ? store.readForSync?.(scope) : undefined;
        const sameSpace = previous !== undefined && previous.meta.dim === dim && previous.meta.model === runtimeKey;
        const previousDim = previous?.meta.dim ?? dim;
        const cache = new Map();
        if (previous !== undefined && sameSpace) {
            for (let i = 0; i < previous.meta.keys.length; i++) {
                const key = previous.meta.keys[i];
                const hash = previous.meta.hashes[i];
                if (key === undefined || hash === undefined)
                    continue;
                const codes = previous.codes;
                const scales = previous.scales;
                if (codes !== undefined && scales !== undefined) {
                    cache.set(key, { hash, codes: codes.subarray(i * previousDim, (i + 1) * previousDim), scale: scales[i] ?? 1 });
                }
                else if (previous.vectors !== undefined) {
                    cache.set(key, { hash, vector: previous.vectors.subarray(i * previousDim, (i + 1) * previousDim) });
                }
                else {
                    cache.set(key, { hash });
                }
            }
        }
        else if (previous === undefined && sparse !== undefined) {
            for (let i = 0; i < sparse.keys.length; i += 1) {
                const key = sparse.keys[i];
                if (key === undefined)
                    continue;
                cache.set(key, { hash: sparse.hashes[i] ?? '' });
            }
        }
        const keys = [];
        const hashes = [];
        const codes = new Int8Array(expanded.length * dim);
        const scales = new Float32Array(expanded.length);
        const scratch = new Float32Array(dim);
        let reused = 0;
        let computed = 0;
        let failed = false;
        let lastYield = Date.now();
        for (let i = 0; i < expanded.length; i++) {
            const entry = expanded[i];
            if (entry === undefined)
                continue;
            const text = embeddingTextOf(entry.text);
            const hash = contentHash(text);
            keys.push(entry.key);
            hashes.push(hash);
            const cached = cache.get(entry.key);
            if (cached !== undefined && cached.hash === hash) {
                if (cached.codes !== undefined) {
                    codes.set(cached.codes, i * dim);
                    scales[i] = cached.scale ?? 1;
                    reused += 1;
                }
                else if (cached.vector !== undefined && cached.vector.length === dim) {
                    scales[i] = quantizeRow(cached.vector, 0, codes, i * dim, dim);
                    reused += 1;
                }
                else if (sparse?.vectorInto(entry.key, scratch, 0) === true) {
                    scales[i] = quantizeRow(scratch, 0, codes, i * dim, dim);
                    reused += 1;
                }
                else {
                    const vector = await embedder.embed(text);
                    if (vector === undefined || vector.length !== dim)
                        failed = true;
                    else
                        scales[i] = quantizeRow(vector, 0, codes, i * dim, dim);
                    computed += 1;
                }
            }
            else {
                const vector = await embedder.embed(text);
                if (vector === undefined || vector.length !== dim)
                    failed = true;
                else
                    scales[i] = quantizeRow(vector, 0, codes, i * dim, dim);
                computed += 1;
            }
            if (failed)
                break;
            if (Date.now() - lastYield >= SLICE_MS) {
                onProgress?.({ scope, done: i + 1, total: expanded.length, reused });
                await new Promise((resolve) => setImmediate(resolve));
                lastYield = Date.now();
            }
        }
        if (failed)
            return 0;
        onProgress?.({ scope, done: expanded.length, total: expanded.length, reused });
        store.write(scope, { model: activeKey(), dim, builtAt: new Date().toISOString(), keys, hashes }, { codes, scales });
        return computed;
    }
    async function append(scope, entries, onProgress) {
        const storeAppend = store.appendBatch;
        if (storeAppend === undefined)
            return undefined;
        const dim = activeDim();
        const fresh = [];
        for (const entry of entries) {
            const text = entry.text.trim();
            if (text === '')
                continue;
            fresh.push({ key: entry.key, text });
        }
        if (fresh.length === 0)
            return 0;
        const codes = new Int8Array(fresh.length * dim);
        const scales = new Float32Array(fresh.length);
        const keys = [];
        const hashes = [];
        let lastYield = Date.now();
        for (let at = 0; at < fresh.length; at += 1) {
            const item = fresh[at];
            if (item === undefined)
                continue;
            const text = embeddingTextOf(item.text);
            const vector = await embedder.embed(text);
            if (vector === undefined || vector.length !== dim)
                return undefined;
            keys.push(item.key);
            hashes.push(contentHash(text));
            scales[at] = quantizeRow(vector, 0, codes, at * dim, dim);
            if (Date.now() - lastYield >= SLICE_MS) {
                onProgress?.({ scope, done: at + 1, total: fresh.length, reused: 0 });
                await new Promise((resolve) => setImmediate(resolve));
                lastYield = Date.now();
            }
        }
        const ok = storeAppend(scope, { model: activeKey(), dim, builtAt: new Date().toISOString() }, { keys, hashes, codes, scales });
        return ok ? fresh.length : undefined;
    }
    async function search(scope, query, limit) {
        const index = store.read(scope);
        if (index === undefined)
            return [];
        const needle = await embedder.embed(query.slice(0, MAX_EMBED_CHARS));
        if (needle === undefined)
            return [];
        const count = index.meta.keys.length;
        const best = new Map();
        const scoreAt = createIndexScorer(index, needle);
        for (let i = 0; i < count; i++) {
            const score = scoreAt(i);
            if (score === undefined)
                continue;
            const key = index.meta.keys[i];
            if (key === undefined)
                continue;
            const base = baseVectorKey(key);
            const previous = best.get(base);
            if (previous === undefined || score > previous)
                best.set(base, score);
        }
        const hits = [...best].map(([key, score]) => ({ key, score }));
        hits.sort((left, right) => right.score - left.score);
        return hits.slice(0, Math.max(1, limit));
    }
    return {
        sync,
        append,
        search,
        stats: () => VECTOR_SCOPES.map((scope) => ({ scope, ...store.stat(scope) })),
    };
}
export function tooShortForVector(query) {
    return query.trim().length <= 2;
}
