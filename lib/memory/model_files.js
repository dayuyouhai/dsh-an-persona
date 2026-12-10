import { MODEL_KINDS } from './model_paths.js';
export const LEGACY_VECTOR_FILES = {
    model: 'model_quantized.onnx',
    config: 'config.json',
    tokenizer: 'tokenizer.json',
    tokenizerConfig: 'tokenizer_config.json',
};
export const MODEL_ASSET_BASE = '';
function assetBase() {
    const override = process.env['DSH_PERSONA_MODEL_BASE'];
    const raw = override !== undefined && override.trim() !== '' ? override : MODEL_ASSET_BASE;
    return raw.trim().replace(/\/+$/u, '');
}
export const downloadAssetBase = assetBase;
const GITHUB_RELEASE_BASE = 'https://github.com/dayuyouhai/dsh-an-persona/releases/download/dsh-an-persona';
export const MODEL_RELEASES = {
    vector: [
        {
            kind: 'vector',
            id: 'bge-small-zh-v1.5/q8',
            label: 'BGE 小模型（中文）',
            version: '1',
            dim: 512,
            quant: 'q8',
            pooling: 'cls',
            note: 'C-MTEB 57.82 · 建库约 0.8h · 最快',
            installedBytes: 24_451_050,
            zip: {
                name: 'bge-small-zh-v1.5-vector.zip',
                bytes: 16_719_929,
                sha256: 'cecc19a59a389cfd5abb62c92ce9b0939f2833865d9bf1c965f51a921034960e',
            },
            files: [
                { name: 'bge-small-zh-v1.5-q8-config.json', asset: 'vector-config.json', bytes: 716, sha256: 'd4193ead3a810fd694fa8a31d7fc72fbaebc0668b603e398734bf2f6538ff42f' },
                { name: 'bge-small-zh-v1.5-q8-tokenizer.json', asset: 'vector-tokenizer.json', bytes: 439_125, sha256: '48cea5d44424912a6fd1ea647bf4fe50b55ab8b1e5879c3275f80e339e8fae26' },
                { name: 'bge-small-zh-v1.5-q8-tokenizer_config.json', asset: 'vector-tokenizer_config.json', bytes: 367, sha256: 'e6f3b96db926a37d4039995fbf5ad17de158dfb8f6343d607e4dbaad18d75f5a' },
                { name: 'bge-small-zh-v1.5-q8.onnx', asset: 'vector-model_quantized.onnx', bytes: 24_010_842, sha256: '15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc' },
            ],
            mirrors: [
                { id: 'github', label: 'GitHub Release', zipUrl: `${GITHUB_RELEASE_BASE}/bge-small-zh-v1.5-vector.zip` },
            ],
        },
        {
            kind: 'vector',
            id: 'bge-large-zh-v1.5/q8',
            label: 'BGE 大模型（中文）',
            version: '1',
            dim: 1024,
            quant: 'q8',
            pooling: 'cls',
            note: 'C-MTEB 64.53 · 建库约 14h · 比 512 准但最慢',
            installedBytes: 327_804_165,
            zip: {
                name: 'bge-large-zh-v1.5-vector.zip',
                bytes: 258_486_592,
                sha256: '22a43b60a895f3293f800e369c81a894128900513a94ed947a3a8f9a01fda1dd',
            },
            files: [
                { name: 'bge-large-zh-v1.5-q8-config.json', asset: 'vector-large-config.json', bytes: 940, sha256: 'b8a4dce1dfa153b714eb25c75b18238ef2b12e4755f998457f60cd872483be66' },
                { name: 'bge-large-zh-v1.5-q8-tokenizer.json', asset: 'vector-large-tokenizer.json', bytes: 439_124, sha256: '7dfbf1966ebf99d471c3796e9b457329d2b2182b817e144f1e904b957745c839' },
                { name: 'bge-large-zh-v1.5-q8-tokenizer_config.json', asset: 'vector-large-tokenizer_config.json', bytes: 394, sha256: 'e1790949631401af1bfb6c9c7aeec7fcf612e274d73579d99f704faea40c8ba7' },
                { name: 'bge-large-zh-v1.5-q8.onnx', asset: 'vector-large-model_quantized.onnx', bytes: 327_363_707, sha256: '49277b15e898b5cd50f87f13f677609a9cdde71d24fa8817477ca50076bf13ef' },
            ],
            mirrors: [
                { id: 'github', label: 'GitHub Release', zipUrl: `${GITHUB_RELEASE_BASE}/bge-large-zh-v1.5-vector.zip` },
            ],
        },
        {
            kind: 'vector',
            id: 'stella-base-zh-v3-1792d/fp32',
            label: 'Stella 中文 v3',
            version: '1',
            dim: 1792,
            quant: 'fp32',
            pooling: 'cls',
            recommended: true,
            note: 'C-MTEB 67.84 · 建库约 8h · 召回最高',
            installedBytes: 414_421_881,
            zip: {
                name: 'stella-base-zh-v3-1792d-vector.zip',
                bytes: 378_051_068,
                sha256: 'f2ab52302ebd2aabfdc3fb39350980ebe776e5445ac026bfa1694977fe95f11d',
            },
            files: [
                { name: 'stella-base-zh-v3-1792d-fp32-config.json', asset: 'vector-stella-config.json', bytes: 554, sha256: '38596ad755b392cb74e6e1900990cd26b3ec4d3ac7eabc71cc5cbd86038a9ab7' },
                { name: 'stella-base-zh-v3-1792d-fp32-tokenizer.json', asset: 'vector-stella-tokenizer.json', bytes: 438_070, sha256: 'fe125d3e93df2eb60a1fa59f676bf84da61deafaae2a53cb42ef95b039d6e5be' },
                { name: 'stella-base-zh-v3-1792d-fp32-tokenizer_config.json', asset: 'vector-stella-tokenizer_config.json', bytes: 380, sha256: '7aec924cb4daf832a6390cd4ab8f206ac87b5b15da74995861847e29801fb634' },
                { name: 'stella-base-zh-v3-1792d-fp32.onnx', asset: 'vector-stella-model.onnx', bytes: 413_982_877, sha256: 'be060b8668d564504b302e507cba58bde033237f823b600f31a9d9762b1423cc' },
            ],
            mirrors: [
                { id: 'github', label: 'GitHub Release', zipUrl: `${GITHUB_RELEASE_BASE}/stella-base-zh-v3-1792d-vector.zip` },
            ],
        },
    ],
    fact: {
        kind: 'fact',
        id: 'structbert-base-fact',
        label: '事实复核模型',
        version: '1',
        installedBytes: 409_624_024,
        zip: {
            name: 'structbert-base-fact.zip',
            bytes: 379_513_462,
            sha256: '95299908bb9144e99607c884b32c3509a3c2e05eeaf6ac642bec540c8a54349e',
        },
        files: [
            { name: 'fact_config.json', asset: 'fact-config.json', bytes: 1056, sha256: '08715d98f93e53da51ceab37af3cd4da506106f987feef7a95e6976b69054c4b' },
            { name: 'fact_tokenizer.json', asset: 'fact-tokenizer.json', bytes: 438_070, sha256: 'fe125d3e93df2eb60a1fa59f676bf84da61deafaae2a53cb42ef95b039d6e5be' },
            { name: 'fact_tokenizer_config.json', asset: 'fact-tokenizer_config.json', bytes: 342, sha256: 'e1121c34065f8c034d38b00f8065c67851454372a0eea52d9a8ad567ee3de270' },
            { name: 'fact_model.onnx', asset: 'fact-model.onnx', bytes: 409_184_216, sha256: '44c320c2232fa15313a83de96051433ceaf08140d493f275be43e42d8018f663' },
        ],
        mirrors: [{ id: 'github', label: 'GitHub Release', zipUrl: `${GITHUB_RELEASE_BASE}/structbert-base-fact.zip` }],
    },
};
export function vectorReleases() {
    return MODEL_RELEASES.vector;
}
export function releaseOf(kind, id) {
    if (kind === 'fact')
        return MODEL_RELEASES.fact.id === id ? MODEL_RELEASES.fact : undefined;
    return MODEL_RELEASES.vector.find((rel) => rel.id === id);
}
export function vectorFilesOf(releaseId, releases = MODEL_RELEASES.vector) {
    const rel = releases.find((one) => one.id === releaseId);
    if (rel === undefined)
        return LEGACY_VECTOR_FILES;
    const names = rel.files.map((file) => file.name);
    const pick = (suffix) => names.find((name) => name === suffix || name.endsWith(`-${suffix}`));
    return {
        model: names.find((name) => name.endsWith('.onnx')) ?? LEGACY_VECTOR_FILES.model,
        config: pick('config.json') ?? LEGACY_VECTOR_FILES.config,
        tokenizer: pick('tokenizer.json') ?? LEGACY_VECTOR_FILES.tokenizer,
        tokenizerConfig: pick('tokenizer_config.json') ?? LEGACY_VECTOR_FILES.tokenizerConfig,
    };
}
export function downloadUrlOf(asset, base) {
    const trimmed = base.trim().replace(/\/+$/u, '');
    return trimmed === '' ? undefined : `${trimmed}/${asset}`;
}
export function sourceOfRelease(rel, mirrorId) {
    const mirror = mirrorId === undefined
        ? rel.mirrors.find((item) => item.zipUrl !== undefined || item.assetBase !== undefined)
        : rel.mirrors.find((item) => item.id === mirrorId);
    if (mirror?.zipUrl !== undefined && mirror.zipUrl !== '')
        return 'zip';
    const base = mirror?.assetBase ?? assetBase();
    if (downloadUrlOf(rel.files[0]?.asset ?? '', base) !== undefined)
        return 'files';
    return 'none';
}
export function downloadSourceOf(kind, releaseId, mirrorId) {
    if (kind === 'fact')
        return sourceOfRelease(MODEL_RELEASES.fact, mirrorId);
    const rel = releaseId === undefined ? MODEL_RELEASES.vector[0] : releaseOf(kind, releaseId);
    return rel === undefined ? 'none' : sourceOfRelease(rel, mirrorId);
}
export function downloadConfigured(kind) {
    if (kind !== undefined)
        return downloadSourceOf(kind) !== 'none';
    return MODEL_KINDS.some((next) => downloadSourceOf(next) !== 'none');
}
