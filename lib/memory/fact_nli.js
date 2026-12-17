import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { modelDir, probeRuntime, resolvePackage, } from './vector/embedder_runtime.js';
export { modelDir as factModelDir };
export const FACT_FILE = {
    model: 'fact_model.onnx',
    modelAlt: 'fact_model_quantized.onnx',
    config: 'fact_config.json',
    tokenizer: 'fact_tokenizer.json',
    tokenizerConfig: 'fact_tokenizer_config.json',
    labelMapping: 'fact_label_mapping.json',
};
function fileOf(dir) {
    const primary = join(dir, FACT_FILE.model);
    if (existsSync(primary))
        return primary;
    const alt = join(dir, FACT_FILE.modelAlt);
    return existsSync(alt) ? alt : undefined;
}
export function probeFactModel(input = {}) {
    const exists = input.exists ?? existsSync;
    const resolve = input.resolve ?? resolvePackage;
    const dir = input.dir ?? modelDir();
    const file = fileOf(dir);
    if (file === undefined) {
        return { ok: false, state: 'missing-model', reason: `事实判官模型缺失：${join(dir, FACT_FILE.model)}` };
    }
    if (!exists(join(dir, FACT_FILE.config)) || !exists(join(dir, FACT_FILE.tokenizer))) {
        return { ok: false, state: 'missing-model', reason: `事实判官模型缺 ${FACT_FILE.config} 或 ${FACT_FILE.tokenizer}：${dir}` };
    }
    const probe = probeRuntime({ modelFile: file, exists, resolve });
    if (!probe.ok) {
        return { ok: false, state: probe.state, reason: '未安装 NLI 运行时（需要 onnxruntime-web 与 @huggingface/tokenizers）' };
    }
    return { ok: true, modelFile: file, ortPath: probe.ortPath, tokPath: probe.tokPath };
}
function readJson(path) {
    try {
        return JSON.parse(readFileSync(path, 'utf8'));
    }
    catch {
        return undefined;
    }
}
export function labelKind(label) {
    const text = label.toUpperCase();
    if (text.includes('ENTAIL') || label.includes('蕴涵'))
        return 'supported';
    if (text.includes('CONTRAD') || label.includes('矛盾'))
        return 'contradicted';
    return 'unsupported';
}
function labelsOf(dir) {
    const config = readJson(join(dir, FACT_FILE.config)) ?? {};
    const id2 = typeof config['id2label'] === 'object' && config['id2label'] !== null
        ? config['id2label']
        : {};
    const mapped = [];
    for (const [id, label] of Object.entries(id2)) {
        const index = Number.parseInt(id, 10);
        if (Number.isFinite(index) && typeof label === 'string')
            mapped[index] = label;
    }
    if (mapped.length > 0)
        return mapped;
    const mapping = readJson(join(dir, FACT_FILE.labelMapping));
    if (mapping !== undefined) {
        const out = [];
        for (const [label, id] of Object.entries(mapping)) {
            if (typeof id === 'number')
                out[id] = label;
        }
        if (out.length > 0)
            return out;
    }
    return [];
}
function modelName(dir) {
    const config = readJson(join(dir, FACT_FILE.config));
    const name = config?.['_name_or_path'];
    if (typeof name === 'string' && name.trim() !== '')
        return name.trim();
    const type = config?.['model_type'];
    return typeof type === 'string' ? type : undefined;
}
export function alignSpeakerForNli(quote) {
    const protectedHeads = new Set(['们', '国', '方', '军', '司', '校', '党', '部', '厂', '店', '村', '县', '市', '省']);
    let out = '';
    for (let index = 0; index < quote.length; index += 1) {
        const char = quote[index] ?? '';
        if (char !== '我') {
            out += char;
            continue;
        }
        const next = quote[index + 1] ?? '';
        if (protectedHeads.has(next)) {
            out += char;
            continue;
        }
        const prev = quote[index - 1] ?? '';
        if (prev !== '' && !/[，。！？、；：\s（(\[【」』"'“”]/.test(prev) && prev !== '和' && prev !== '跟' && prev !== '与') {
            out += char;
            continue;
        }
        out += '他';
    }
    return out;
}
export function neutralizeThirdPerson(text) {
    return text.replace(/(^|[，。！？、；：\s（(\[【」』"'“”])(他|她|Ta|ta)(?!们|国|方|军|司|校|党|部|厂|店|村|县|市|省)/gu, '$1对方');
}
export function createFactNliJudge(options = {}) {
    const dir = options.dir ?? modelDir();
    let state = 'idle';
    let reason;
    let session;
    let tokenizer;
    let ort;
    let loading;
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
            const probe = probeFactModel({ dir });
            if (!probe.ok) {
                setError(probe.state, probe.reason);
                return;
            }
            try {
                const ortRaw = (await import(pathToFileURL(probe.ortPath).href));
                const tokRaw = (await import(pathToFileURL(probe.tokPath).href));
                const ortModule = {
                    ...(ortRaw['default'] ?? {}),
                    ...ortRaw,
                };
                const tokModule = {
                    ...(tokRaw['default'] ?? {}),
                    ...tokRaw,
                };
                const wasmFile = join(probe.ortPath, '..', 'ort-wasm-simd-threaded.wasm');
                ortModule.env.wasm.wasmBinary = new Uint8Array(readFileSync(wasmFile));
                ortModule.env.wasm.numThreads = 1;
                ortModule.env.logLevel = 'error';
                const model = new Uint8Array(readFileSync(probe.modelFile));
                session = await ortModule.InferenceSession.create(model, {
                    executionProviders: ['wasm'],
                    graphOptimizationLevel: 'all',
                });
                const configPath = join(dir, FACT_FILE.tokenizerConfig);
                const tokenizerConfig = existsSync(configPath) ? readJson(configPath) : {};
                tokenizer = new tokModule.Tokenizer(readJson(join(dir, FACT_FILE.tokenizer)) ?? {}, tokenizerConfig ?? {});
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
    const snapshot = () => {
        const model = modelName(dir);
        if (state === 'idle') {
            const probe = probeFactModel({ dir });
            if (!probe.ok) {
                return {
                    state: probe.state,
                    reason: probe.reason,
                    ...(model === undefined ? {} : { model }),
                    ...(labelsOf(dir).length === 0 ? {} : { labels: labelsOf(dir) }),
                };
            }
        }
        return {
            state,
            ...(reason === undefined ? {} : { reason }),
            ...(model === undefined ? {} : { model }),
            ...(labelsOf(dir).length === 0 ? {} : { labels: labelsOf(dir) }),
        };
    };
    const alignSpeaker = alignSpeakerForNli;
    async function judge(rows, threshold) {
        await load();
        if (session === undefined || tokenizer === undefined || ort === undefined) {
            return { error: reason ?? 'fact-nli-not-ready' };
        }
        const labels = labelsOf(dir);
        if (labels.length < 3)
            return { error: 'fact-nli-labels-missing' };
        const out = [];
        try {
            for (const row of rows) {
                const quote = neutralizeThirdPerson(alignSpeaker(row.quote.trim()));
                const claim = neutralizeThirdPerson(row.claim.trim());
                if (quote === '' || claim === '') {
                    out.push({ verdict: 'unsupported', evidence: '', label: 'empty', confidence: 0, scores: [], margin: 0 });
                    continue;
                }
                const encoding = tokenizer.encode(quote, { text_pair: claim, return_token_type_ids: true });
                const length = encoding.ids.length;
                const types = encoding.token_type_ids ?? new Array(length).fill(0);
                const feeds = {
                    input_ids: new ort.Tensor('int64', BigInt64Array.from(encoding.ids, BigInt), [1, length]),
                    attention_mask: new ort.Tensor('int64', BigInt64Array.from(encoding.attention_mask, BigInt), [1, length]),
                };
                if (session.inputNames.includes('token_type_ids')) {
                    feeds['token_type_ids'] = new ort.Tensor('int64', BigInt64Array.from(types, BigInt), [1, length]);
                }
                const result = await session.run(feeds);
                const key = session.outputNames[0];
                const tensor = key === undefined ? undefined : result[key];
                if (tensor === undefined || tensor.data.length < 3)
                    return { error: 'fact-nli-output-shape' };
                const logits = Array.from(tensor.data.slice(0, 3));
                const max = Math.max(...logits);
                const exps = logits.map((value) => Math.exp(value - max));
                const sum = exps.reduce((a, b) => a + b, 0) || 1;
                const probs = exps.map((value) => value / sum);
                const best = probs.indexOf(Math.max(...probs));
                const label = labels[best] ?? '';
                const confidence = probs[best] ?? 0;
                const sorted = [...probs].sort((a, b) => b - a);
                const margin = (sorted[0] ?? 0) - (sorted[1] ?? 0);
                const verdict = confidence < threshold ? 'unsupported' : labelKind(label);
                out.push({
                    verdict,
                    evidence: verdict === 'unsupported' ? '' : row.quote,
                    label,
                    confidence,
                    scores: probs,
                    margin,
                });
            }
            return out;
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            setError('error', message);
            return { error: message };
        }
    }
    const dispose = async () => {
        if (session?.release !== undefined)
            await session.release();
        session = undefined;
        tokenizer = undefined;
        ort = undefined;
        loading = undefined;
    };
    return {
        status: snapshot,
        judge,
        async reload() {
            await dispose();
            state = 'idle';
            reason = undefined;
            return snapshot();
        },
        dispose,
    };
}
