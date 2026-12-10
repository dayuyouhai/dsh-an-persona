import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { LEGACY_VECTOR_FILES } from '../model_files.js';
import { modelDir, probeRuntime, resolvePackage, statusOf, VECTOR_DIM, WASM_THREADS, } from './embedder_runtime.js';
export { VECTOR_DIM, probeRuntime, statusOf } from './embedder_runtime.js';
function filePathOf(dir, name) {
    return join(dir, name);
}
export function createInlineEmbedder(options = {}) {
    const dir = options.dir ?? modelDir();
    const dim = options.dim ?? VECTOR_DIM;
    const pooling = options.pooling ?? 'cls';
    const files = options.files ?? LEGACY_VECTOR_FILES;
    const modelPath = () => filePathOf(dir, files.model);
    let loading;
    let session;
    let tokenizer;
    let ort;
    let state = 'idle';
    let reason;
    const setError = (next, message) => {
        state = next;
        reason = message;
        session = undefined;
        tokenizer = undefined;
    };
    async function load() {
        if (session !== undefined && tokenizer !== undefined)
            return;
        if (loading !== undefined)
            return loading;
        loading = (async () => {
            const modelFile = modelPath();
            const probe = probeRuntime({
                modelFile,
                exists: (path) => existsSync(path),
                resolve: resolvePackage,
            });
            if (!probe.ok) {
                setError(probe.state, probe.reason);
                return;
            }
            const { ortPath, tokPath } = probe;
            try {
                const ortRaw = (await import(pathToFileURL(ortPath).href));
                const tokRaw = (await import(pathToFileURL(tokPath).href));
                const ortModule = {
                    ...(ortRaw['default'] ?? {}),
                    ...ortRaw,
                };
                const tokModule = {
                    ...(tokRaw['default'] ?? {}),
                    ...tokRaw,
                };
                const wasmFile = join(dirname(ortPath), 'ort-wasm-simd-threaded.wasm');
                ortModule.env.wasm.wasmBinary = new Uint8Array(readFileSync(wasmFile));
                ortModule.env.wasm.numThreads = WASM_THREADS;
                ortModule.env.logLevel = 'error';
                const model = new Uint8Array(readFileSync(modelFile));
                session = await ortModule.InferenceSession.create(model, {
                    executionProviders: ['wasm'],
                    graphOptimizationLevel: 'all',
                });
                tokenizer = new tokModule.Tokenizer(JSON.parse(readFileSync(filePathOf(dir, files.tokenizer), 'utf8')), JSON.parse(readFileSync(filePathOf(dir, files.tokenizerConfig), 'utf8')));
                ort = ortModule;
                state = 'ready';
                reason = undefined;
            }
            catch (error) {
                setError('error', error instanceof Error ? error.message : String(error));
            }
        })();
        try {
            await loading;
        }
        finally {
            loading = undefined;
        }
    }
    async function embed(text) {
        const trimmed = text.trim();
        if (trimmed === '')
            return undefined;
        await load();
        if (session === undefined || tokenizer === undefined || ort === undefined)
            return undefined;
        try {
            const encoding = tokenizer.encode(trimmed);
            const length = encoding.ids.length;
            const types = encoding.token_type_ids ?? new Array(length).fill(0);
            const feeds = {
                input_ids: new ort.Tensor('int64', BigInt64Array.from(encoding.ids, BigInt), [1, length]),
                attention_mask: new ort.Tensor('int64', BigInt64Array.from(encoding.attention_mask, BigInt), [1, length]),
            };
            if (session.inputNames.includes('token_type_ids')) {
                feeds['token_type_ids'] = new ort.Tensor('int64', BigInt64Array.from(types, BigInt), [1, length]);
            }
            const out = await session.run(feeds);
            const key = session.outputNames.includes('last_hidden_state')
                ? 'last_hidden_state'
                : session.outputNames[0];
            const tensor = key === undefined ? undefined : out[key];
            if (tensor === undefined)
                return undefined;
            const pooled = poolLastHidden(tensor.data, dim, length, encoding.attention_mask, pooling);
            return normalize(pooled);
        }
        catch (error) {
            reason = error instanceof Error ? error.message : String(error);
            return undefined;
        }
    }
    const snapshot = () => statusOf(state, reason, probeRuntime({
        modelFile: modelPath(),
        exists: (path) => existsSync(path),
        resolve: resolvePackage,
    }), dim);
    return {
        embed,
        status: snapshot,
        async warmup() {
            await load();
            return snapshot();
        },
        async dispose() {
            if (session?.release !== undefined)
                await session.release();
            session = undefined;
            tokenizer = undefined;
            loading = undefined;
        },
    };
}
function poolLastHidden(data, dim, length, mask, pooling) {
    if (pooling !== 'mean' || length <= 1)
        return data.slice(0, dim);
    const out = new Float32Array(dim);
    let tokens = 0;
    for (let t = 0; t < length; t += 1) {
        if ((mask[t] ?? 0) === 0)
            continue;
        tokens += 1;
        for (let d = 0; d < dim; d += 1)
            out[d] = (out[d] ?? 0) + (data[t * dim + d] ?? 0);
    }
    if (tokens === 0)
        return data.slice(0, dim);
    for (let d = 0; d < dim; d += 1)
        out[d] = (out[d] ?? 0) / tokens;
    return out;
}
function normalize(vector) {
    let sum = 0;
    for (const value of vector)
        sum += value * value;
    const norm = Math.sqrt(sum) || 1;
    const out = new Float32Array(vector.length);
    for (let i = 0; i < vector.length; i++)
        out[i] = (vector[i] ?? 0) / norm;
    return out;
}
const EMBED_TIMEOUT_MS = 30_000;
const WARMUP_TIMEOUT_MS = 60_000;
export function createEmbedder(options = {}) {
    const dir = options.dir ?? modelDir();
    const dim = options.dim ?? VECTOR_DIM;
    const files = options.files ?? LEGACY_VECTOR_FILES;
    let worker;
    let inline;
    let broken = false;
    let state = 'idle';
    let reason;
    let seq = 0;
    const waiting = new Map();
    const inlineEmbedder = () => {
        inline ??= createInlineEmbedder(options);
        return inline;
    };
    const messageOf = (error) => (error instanceof Error ? error.message : String(error));
    const fail = (message) => {
        broken = true;
        state = 'error';
        reason = `worker: ${message}`;
        const current = worker;
        worker = undefined;
        if (current !== undefined) {
            try {
                void current.terminate();
            }
            catch { }
        }
        for (const [, item] of waiting) {
            clearTimeout(item.timer);
            item.reject(new Error(message));
        }
        waiting.clear();
    };
    const start = () => {
        if (worker !== undefined)
            return worker;
        if (broken)
            return undefined;
        try {
            const created = new Worker(new URL('./embed_worker.js', import.meta.url), {
                workerData: { dir, dim, pooling: options.pooling ?? 'cls', files },
            });
            created.unref();
            created.on('message', (reply) => {
                const item = waiting.get(reply.id);
                if (item === undefined)
                    return;
                waiting.delete(reply.id);
                clearTimeout(item.timer);
                item.resolve(reply);
            });
            created.on('error', (error) => fail(error.message));
            created.on('exit', (code) => {
                if (code !== 0)
                    fail(`退出码 ${code}`);
            });
            worker = created;
            return created;
        }
        catch (error) {
            fail(messageOf(error));
            return undefined;
        }
    };
    const request = (body, timeoutMs) => new Promise((resolve, reject) => {
        const target = start();
        if (target === undefined) {
            reject(new Error('worker 不可用'));
            return;
        }
        seq += 1;
        const id = seq;
        const timer = setTimeout(() => {
            waiting.delete(id);
            reject(new Error('worker 超时'));
        }, timeoutMs);
        waiting.set(id, { resolve, reject, timer });
        target.postMessage({ id, ...body });
    });
    return {
        async embed(text) {
            if (!broken) {
                try {
                    const reply = await request({ kind: 'embed', text }, EMBED_TIMEOUT_MS);
                    if (reply.error !== undefined)
                        throw new Error(reply.error);
                    if (reply.vector instanceof Float32Array) {
                        state = 'ready';
                        reason = undefined;
                        return reply.vector;
                    }
                    throw new Error('worker 没有返回向量');
                }
                catch (error) {
                    fail(messageOf(error));
                }
            }
            return inlineEmbedder().embed(text);
        },
        status() {
            if (broken)
                return inlineEmbedder().status();
            return statusOf(state, reason, probeRuntime({
                modelFile: filePathOf(dir, files.model),
                exists: (path) => existsSync(path),
                resolve: resolvePackage,
            }), dim);
        },
        async warmup() {
            if (!broken) {
                try {
                    const reply = await request({ kind: 'warmup' }, WARMUP_TIMEOUT_MS);
                    if (reply.status !== undefined) {
                        state = reply.status.state;
                        reason = reply.status.reason;
                        return reply.status;
                    }
                    throw new Error('worker 没有返回状态');
                }
                catch (error) {
                    fail(messageOf(error));
                }
            }
            return inlineEmbedder().warmup();
        },
        async dispose() {
            broken = true;
            const current = worker;
            worker = undefined;
            if (current !== undefined)
                await current.terminate();
            await inline?.dispose();
        },
    };
}
