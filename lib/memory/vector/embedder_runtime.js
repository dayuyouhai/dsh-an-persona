import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { PACKAGE_ROOT } from '../../core/paths.js';
export { PACKAGE_ROOT };
export { modelDir, modelFile } from '../model_paths.js';
export const VECTOR_DIM = 512;
export const WASM_THREADS = 1;
function requireFrom(base) {
    try {
        return createRequire(base);
    }
    catch {
        return undefined;
    }
}
function candidateBases() {
    const list = [import.meta.url];
    const entry = process.argv[1];
    if (typeof entry === 'string' && entry !== '')
        list.push(pathToFileURL(entry));
    const home = process.env['DSH_HOME'];
    const profile = process.env['DSH_PROFILE'];
    if (typeof home === 'string' && typeof profile === 'string') {
        list.push(pathToFileURL(join(home, 'profiles', profile, 'package.json')));
    }
    return list;
}
export function preferOrtNodeEsm(resolved, exists) {
    const name = basename(resolved);
    if (!/^ort(?:\.node|\.bundle)?\.min\.(?:js|mjs)$/u.test(name))
        return resolved;
    const candidate = join(dirname(resolved), 'ort.node.min.mjs');
    return exists(candidate) ? candidate : resolved;
}
export function resolvePackage(name) {
    for (const base of candidateBases()) {
        const require = requireFrom(base);
        if (require === undefined)
            continue;
        try {
            return require.resolve(name);
        }
        catch {
        }
    }
    return undefined;
}
export function probeRuntime(input) {
    if (!input.exists(input.modelFile)) {
        return { ok: false, state: 'missing-model', reason: `模型文件缺失：${input.modelFile}` };
    }
    const resolvedOrt = input.resolve('onnxruntime-web');
    const ortPath = resolvedOrt === undefined ? undefined : preferOrtNodeEsm(resolvedOrt, input.exists);
    const tokPath = input.resolve('@huggingface/tokenizers');
    if (ortPath === undefined || tokPath === undefined) {
        return {
            ok: false,
            state: 'missing-runtime',
            reason: '未安装向量运行时（需要 onnxruntime-web 与 @huggingface/tokenizers）',
        };
    }
    return { ok: true, ortPath, tokPath };
}
export function statusOf(internal, reason, probe, dim = VECTOR_DIM) {
    if (internal === 'idle' && !probe.ok) {
        return { state: probe.state, reason: probe.reason, dim };
    }
    return { state: internal, ...(reason === undefined ? {} : { reason }), dim };
}
