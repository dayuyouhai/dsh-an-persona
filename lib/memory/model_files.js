import { MODEL_KINDS } from './model_paths.js';
export const MODEL_ASSET_BASE = '';
function assetBase() {
    const override = process.env['DSH_PERSONA_MODEL_BASE'];
    const raw = override !== undefined && override.trim() !== '' ? override : MODEL_ASSET_BASE;
    return raw.trim().replace(/\/+$/u, '');
}
export const MODEL_RELEASES = {
    vector: {
        kind: 'vector',
        id: 'bge-small-zh-v1.5',
        label: '向量模型',
        version: '1',
        provider: 'local',
        billing: 'free',
        privacy: 'local',
        installedBytes: 24_451_050,
        zip: {
            name: 'bge-small-zh-v1.5-vector.zip',
            bytes: 16_142_435,
            sha256: 'deaa492a48c0dc53b7c3dbc797b16bac955fecf5a06df2769e482c56d6c1f730',
        },
        zipUrl: 'https://github.com/dayuyouhai/dsh-an-persona/releases/download/dsh-an-persona/bge-small-zh-v1.5-vector.zip',
        mirrors: [
            {
                id: 'modelscope',
                label: 'ModelScope',
                base: 'https://modelscope.cn/models/Xenova/bge-small-zh-v1.5/resolve/master',
                paths: {
                    'config.json': 'config.json',
                    'tokenizer.json': 'tokenizer.json',
                    'tokenizer_config.json': 'tokenizer_config.json',
                    'model_quantized.onnx': 'onnx/model_quantized.onnx',
                },
            },
        ],
        files: [
            { name: 'config.json', asset: 'vector-config.json', bytes: 716, sha256: 'd4193ead3a810fd694fa8a31d7fc72fbaebc0668b603e398734bf2f6538ff42f' },
            { name: 'tokenizer.json', asset: 'vector-tokenizer.json', bytes: 439_125, sha256: '48cea5d44424912a6fd1ea647bf4fe50b55ab8b1e5879c3275f80e339e8fae26' },
            { name: 'tokenizer_config.json', asset: 'vector-tokenizer_config.json', bytes: 367, sha256: 'e6f3b96db926a37d4039995fbf5ad17de158dfb8f6343d607e4dbaad18d75f5a' },
            { name: 'model_quantized.onnx', asset: 'vector-model_quantized.onnx', bytes: 24_010_842, sha256: '15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc' },
        ],
    },
    fact: {
        kind: 'fact',
        id: 'structbert-base-fact',
        label: '事实复核模型',
        version: '1',
        provider: 'local',
        billing: 'free',
        privacy: 'local',
        installedBytes: 409_624_024,
        zip: {
            name: 'structbert-base-fact.zip',
            bytes: 379_513_462,
            sha256: '95299908bb9144e99607c884b32c3509a3c2e05eeaf6ac642bec540c8a54349e',
        },
        zipUrl: 'https://github.com/dayuyouhai/dsh-an-persona/releases/download/dsh-an-persona/structbert-base-fact.zip',
        files: [
            { name: 'fact_config.json', asset: 'fact-config.json', bytes: 1056, sha256: '08715d98f93e53da51ceab37af3cd4da506106f987feef7a95e6976b69054c4b' },
            { name: 'fact_tokenizer.json', asset: 'fact-tokenizer.json', bytes: 438_070, sha256: 'fe125d3e93df2eb60a1fa59f676bf84da61deafaae2a53cb42ef95b039d6e5be' },
            { name: 'fact_tokenizer_config.json', asset: 'fact-tokenizer_config.json', bytes: 342, sha256: 'e1121c34065f8c034d38b00f8065c67851454372a0eea52d9a8ad567ee3de270' },
            { name: 'fact_model.onnx', asset: 'fact-model.onnx', bytes: 409_184_216, sha256: '44c320c2232fa15313a83de96051433ceaf08140d493f275be43e42d8018f663' },
        ],
    },
};
export function downloadUrlOf(asset) {
    const base = assetBase();
    return base === '' ? undefined : `${base}/${asset}`;
}
export function downloadPlansOf(rel) {
    const plans = [];
    if (assetBase() === '') {
        for (const mirror of rel.mirrors ?? []) {
            const base = mirror.base.replace(/\/+$/u, '');
            const files = rel.files.map((file) => {
                const path = mirror.paths[file.name];
                return path === undefined ? undefined : { file, url: `${base}/${path.replace(/^\/+/u, '')}` };
            });
            if (files.every((item) => item !== undefined)) {
                plans.push({ id: mirror.id, label: mirror.label, kind: 'files', files });
            }
        }
    }
    if (rel.zipUrl !== undefined && rel.zipUrl !== '') {
        plans.push({ id: 'github', label: 'GitHub', kind: 'zip', zipUrl: rel.zipUrl, files: [] });
        return plans;
    }
    const first = rel.files[0];
    if (first !== undefined && downloadUrlOf(first.asset) !== undefined) {
        const files = rel.files.map((file) => ({ file, url: downloadUrlOf(file.asset) }));
        plans.push({ id: 'release', label: '发布包', kind: 'files', files });
    }
    return plans;
}
export function sourceOfRelease(rel) {
    return downloadPlansOf(rel)[0]?.kind ?? 'none';
}
export function downloadSourceOf(kind) {
    return sourceOfRelease(MODEL_RELEASES[kind]);
}
export function downloadConfigured(kind) {
    if (kind !== undefined)
        return downloadSourceOf(kind) !== 'none';
    return MODEL_KINDS.some((next) => downloadSourceOf(next) !== 'none');
}
