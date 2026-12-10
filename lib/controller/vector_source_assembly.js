import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createEmbedder } from '../memory/vector/embedder.js';
import { resolveVectorSource } from '../memory/vector/source.js';
import { createApiEmbedder, getApiKey, listApiSources, resolveKeyRef } from '../memory/api_source.js';
import { vectorFilesOf, vectorReleases } from '../memory/model_files.js';
import { readCustomMeta } from '../memory/model_assets.js';
export function customDirFor(stateDir) {
    return join(stateDir, 'custom');
}
export function createSourceResolver(stateDir, releasedRoot) {
    return {
        manifestDimOf: (releaseId) => vectorReleases().find((rel) => rel.id === releaseId)?.dim,
        manifestFilesOf: (releaseId) => vectorFilesOf(releaseId),
        releasedDirOf: () => releasedRoot,
        customDirOf: () => {
            const dir = customDirFor(stateDir);
            return existsSync(join(dir, 'model_quantized.onnx')) ? dir : undefined;
        },
        customMetaOf: () => readCustomMeta(customDirFor(stateDir)),
        apiSourceOf: (slug) => {
            const row = listApiSources(stateDir).find((item) => item.slug === slug);
            if (row === undefined)
                return undefined;
            return { baseUrl: row.baseUrl, model: row.model, dim: row.dim, probeState: row.probeState };
        },
    };
}
export function embedderForSource(point, opts) {
    if (point.provider === 'api' && point.api !== undefined) {
        const row = listApiSources(opts.stateDir).find((one) => one.slug === point.api?.slug);
        const key = getApiKey(opts.stateDir, point.api.slug) ?? resolveKeyRef(row?.keyRef);
        return createApiEmbedder(point.api.baseUrl, point.api.model, point.api.dim, key, opts.fetchImpl);
    }
    const local = point.local;
    if (local === undefined)
        return createEmbedder({ dir: opts.releasedRoot, dim: point.dim });
    return createEmbedder({
        dir: local.dir ?? opts.releasedRoot,
        dim: local.dim,
        pooling: local.pooling,
        ...(local.files === undefined ? {} : { files: local.files }),
    });
}
export function listVectorSourceRows(stateDir, resolver) {
    const rows = [];
    for (const rel of vectorReleases()) {
        const resolved = resolveVectorSource(`local:${rel.id}`, resolver);
        rows.push({
            sourceId: `local:${rel.id}`,
            label: `${rel.label}${rel.quant !== undefined ? `（${rel.quant}）` : ''}`,
            dim: rel.dim ?? 0,
            available: resolved.ok,
            ...(resolved.ok ? {} : { reason: resolved.reason }),
        });
    }
    if (readCustomMeta(customDirFor(stateDir)) !== undefined) {
        const resolved = resolveVectorSource('local:custom', resolver);
        const meta = readCustomMeta(customDirFor(stateDir));
        rows.push({
            sourceId: 'local:custom',
            label: '自定义模型（本机上传）',
            dim: meta?.dim ?? 0,
            available: resolved.ok,
            ...(resolved.ok ? {} : { reason: resolved.reason }),
        });
    }
    for (const row of listApiSources(stateDir)) {
        rows.push({
            sourceId: `api:${row.slug}`,
            label: `${row.name}（API · ${row.model}）`,
            dim: row.dim,
            available: row.probeState === 'ok',
            ...(row.probeState === 'ok' ? {} : { reason: row.probeReason ?? '探活未通过' }),
        });
    }
    return rows;
}
