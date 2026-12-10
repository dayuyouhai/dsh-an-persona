import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { LEGACY_VECTOR_FILES } from '../model_files.js';
export const DEFAULT_VECTOR_RELEASE = 'bge-small-zh-v1.5/q8';
export const CUSTOM_VECTOR_RELEASE = 'custom';
export function readVectorSource(stateDir) {
    try {
        const raw = JSON.parse(readFileSync(`${stateDir}/vector-source.json`, 'utf8'));
        if (typeof raw['sourceId'] !== 'string' || raw['sourceId'] === '')
            return undefined;
        return { sourceId: raw['sourceId'], updatedAt: typeof raw['updatedAt'] === 'string' ? raw['updatedAt'] : '' };
    }
    catch {
        return undefined;
    }
}
export function writeVectorSource(stateDir, sourceId) {
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(`${stateDir}/vector-source.json`, JSON.stringify({ sourceId, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
}
export function runtimeKeyOf(point) {
    if (point.provider === 'api' && point.api !== undefined) {
        return `api:${point.api.slug}/${point.api.model}@${point.api.dim}`;
    }
    return point.local?.releaseId ?? DEFAULT_VECTOR_RELEASE;
}
export function resolveVectorSource(sourceId, r) {
    if (sourceId.startsWith('api:')) {
        const slug = sourceId.slice('api:'.length);
        if (slug === '')
            return { ok: false, reason: 'API 来源标识为空' };
        const record = r.apiSourceOf(slug);
        if (record === undefined)
            return { ok: false, reason: `API 来源 ${slug} 不存在` };
        if (record.probeState === 'failed')
            return { ok: false, reason: `API 来源 ${slug} 上次探活失败` };
        const dim = record.dim ?? 0;
        if (dim <= 0)
            return { ok: false, reason: `API 来源 ${slug} 维度未知（先探活）` };
        return {
            ok: true,
            point: {
                sourceId,
                provider: 'api',
                runtimeKey: `api:${slug}/${record.model}@${dim}`,
                dim,
                api: { slug, name: slug, baseUrl: record.baseUrl, model: record.model, dim },
            },
        };
    }
    const releaseId = sourceId.startsWith('local:') ? sourceId.slice('local:'.length) : sourceId;
    if (releaseId === CUSTOM_VECTOR_RELEASE) {
        const custom = r.customDirOf();
        const meta = r.customMetaOf();
        if (custom === undefined || meta === undefined)
            return { ok: false, reason: '尚未上传自定义模型' };
        return {
            ok: true,
            point: {
                sourceId: `local:${CUSTOM_VECTOR_RELEASE}`,
                provider: 'local',
                runtimeKey: CUSTOM_VECTOR_RELEASE,
                dim: meta.dim,
                local: { releaseId: CUSTOM_VECTOR_RELEASE, dir: custom, dim: meta.dim, pooling: meta.pooling },
            },
        };
    }
    const dim = r.manifestDimOf(releaseId);
    if (dim === undefined) {
        return { ok: false, reason: `发布物 ${releaseId} 不在模型清单里` };
    }
    const dir = r.releasedDirOf();
    if (dir === undefined || !existsSync(dir)) {
        return { ok: false, reason: '模型目录不存在（先下载或上传模型）' };
    }
    const declared = r.manifestFilesOf(releaseId);
    const files = layoutOf(dir, declared, releaseId === DEFAULT_VECTOR_RELEASE ? LEGACY_VECTOR_FILES : undefined);
    if (files === undefined) {
        return { ok: false, reason: `模型文件缺失（${releaseId}），先下载或上传这一版` };
    }
    return {
        ok: true,
        point: {
            sourceId: `local:${releaseId}`,
            provider: 'local',
            runtimeKey: releaseId,
            dim,
            local: {
                releaseId,
                dir,
                dim,
                pooling: 'cls',
                files,
            },
        },
    };
}
function layoutOf(dir, declared, legacy) {
    const complete = (files) => Object.values(files).every((name) => existsSync(join(dir, name)));
    if (complete(declared))
        return declared;
    if (legacy !== undefined && complete(legacy))
        return legacy;
    return undefined;
}
export function defaultVectorSource(r) {
    const resolved = resolveVectorSource(`local:${DEFAULT_VECTOR_RELEASE}`, r);
    return resolved.ok ? resolved.point : undefined;
}
export function writeFileAtomic(path, content) {
    mkdirSync(dirname(path), { recursive: true });
    const temp = `${path}.tmp`;
    writeFileSync(temp, content, 'utf8');
    try {
        renameSync(temp, path);
    }
    catch {
        writeFileSync(path, content, 'utf8');
    }
}
