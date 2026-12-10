import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createModelAssets } from '../../memory/model_assets.js';
import { LEGACY_VECTOR_FILES, MODEL_RELEASES, downloadConfigured, downloadSourceOf, vectorFilesOf } from '../../memory/model_files.js';
import { dismissGuide, readGuide } from '../../memory/model_guide.js';
import { createModelDownloader } from '../../memory/model_download.js';
import { modelDir } from '../../memory/model_paths.js';
import { DEFAULT_VECTOR_RELEASE } from '../../memory/vector/source.js';
import { API_PREFIX, readJsonBody, sendJson } from './http.js';
let singleton;
function activeSourceIdOf(search) {
    const fn = search.activeSourceId;
    return fn === undefined ? undefined : () => fn();
}
function downloaderOf(deps) {
    if (singleton === undefined) {
        const activeSourceId = activeSourceIdOf(deps.search);
        singleton = createModelDownloader({
            vectors: deps.search,
            ...(deps.factAudit === undefined ? {} : { factAudit: deps.factAudit }),
            ...(activeSourceId === undefined ? {} : { activeSourceId }),
        });
        singleton.restore();
    }
    return singleton;
}
export function clearDownloadTask(kind, deps, releaseId) {
    return downloaderOf(deps).clear(kind, releaseId);
}
function vectorInstalled(releaseId) {
    const dir = modelDir();
    const complete = (files) => Object.values(files).every((name) => existsSync(join(dir, name)));
    if (complete(vectorFilesOf(releaseId)))
        return true;
    return releaseId === DEFAULT_VECTOR_RELEASE && complete(LEGACY_VECTOR_FILES);
}
function catalogView(activeSourceId) {
    const out = { configured: downloadConfigured() };
    out['vector'] = MODEL_RELEASES.vector.map((rel) => {
        const source = downloadSourceOf('vector', rel.id);
        return {
            kind: 'vector',
            id: rel.id,
            label: rel.label,
            version: rel.version,
            dim: rel.dim,
            quant: rel.quant,
            pooling: rel.pooling,
            recommended: rel.recommended === true,
            note: rel.note,
            installed: vectorInstalled(rel.id),
            active: activeSourceId === `local:${rel.id}`,
            installedBytes: rel.installedBytes,
            zipBytes: rel.zip.bytes,
            zipName: rel.zip.name,
            downloadable: source !== 'none',
            source,
            mirrors: rel.mirrors.map((mirror) => ({
                id: mirror.id,
                label: mirror.label,
                ready: mirror.zipUrl !== undefined || mirror.assetBase !== undefined,
            })),
            files: rel.files.map((file) => ({ name: file.name, bytes: file.bytes })),
        };
    });
    const fact = MODEL_RELEASES.fact;
    out['fact'] = {
        kind: 'fact',
        id: fact.id,
        label: fact.label,
        version: fact.version,
        installedBytes: fact.installedBytes,
        zipBytes: fact.zip.bytes,
        zipName: fact.zip.name,
        downloadable: downloadSourceOf('fact') !== 'none',
        source: downloadSourceOf('fact'),
        files: fact.files.map((file) => ({ name: file.name, bytes: file.bytes })),
    };
    return out;
}
export async function handleModelKinds(req, res, path, deps, downloader) {
    if (path === `${API_PREFIX}/model/assets`) {
        const activeSourceId = activeSourceIdOf(deps.search);
        const assets = deps.modelAssets ?? createModelAssets({
            vectors: deps.search,
            ...(deps.factAudit === undefined ? {} : { factAudit: deps.factAudit }),
            ...(activeSourceId === undefined ? {} : { activeSourceId }),
        });
        const engine = downloader ?? downloaderOf(deps);
        const installed = assets.status();
        const downloads = engine.status();
        const activeId = activeSourceId?.();
        for (const [key, task] of Object.entries(downloads)) {
            const kind = task.kind;
            const model = installed[kind];
            const built = model !== undefined && (model.state === 'ready' || model.state === 'idle');
            if (built && (task.state === 'failed' || task.state === 'cancelled' || task.state === 'paused'))
                delete downloads[key];
        }
        sendJson(res, 200, {
            ok: true,
            root: modelDir(),
            configured: downloadConfigured(),
            installed,
            catalog: catalogView(activeId),
            downloads,
            guide: readGuide(),
        });
        return true;
    }
    if (path === `${API_PREFIX}/model/guide`) {
        sendJson(res, 200, { ok: true, guide: dismissGuide() });
        return true;
    }
    if (path === `${API_PREFIX}/model/download` || path === `${API_PREFIX}/model/download/cancel`) {
        let body;
        try {
            body = await readJsonBody(req, 1024);
        }
        catch (error) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
            return true;
        }
        const raw = typeof body === 'object' && body !== null ? body : {};
        const kind = raw['kind'];
        if (kind !== 'vector' && kind !== 'fact') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-model-kind', message: 'kind 必须是 vector 或 fact' } });
            return true;
        }
        const releaseId = typeof raw['releaseId'] === 'string' && raw['releaseId'] !== '' ? raw['releaseId'] : undefined;
        const mirror = typeof raw['mirror'] === 'string' && raw['mirror'] !== '' ? raw['mirror'] : undefined;
        const engine = downloader ?? downloaderOf(deps);
        if (path.endsWith('/cancel')) {
            sendJson(res, 200, { ok: true, cancelled: engine.cancel(kind, releaseId) });
            return true;
        }
        const result = await engine.start(kind, releaseId, mirror);
        if (!result.ok) {
            const code = result.error === 'not-configured' ? 409 : 400;
            sendJson(res, code, {
                ok: false,
                error: {
                    code: result.error,
                    message: result.error === 'not-configured' ? '这个模型还没有下载地址；可以先手动上传 zip，或等发布版填好' : result.error,
                },
            });
            return true;
        }
        sendJson(res, 200, { ok: true, task: result.task });
        return true;
    }
    return false;
}
