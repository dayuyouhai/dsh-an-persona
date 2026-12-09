import { createModelAssets } from '../../memory/model_assets.js';
import { MODEL_RELEASES, downloadConfigured, downloadPlansOf, downloadSourceOf } from '../../memory/model_files.js';
import { dismissGuide, readGuide } from '../../memory/model_guide.js';
import { createModelDownloader } from '../../memory/model_download.js';
import { modelDir, MODEL_KINDS } from '../../memory/model_paths.js';
import { API_PREFIX, readJsonBody, sendJson } from './http.js';
let singleton;
function downloaderOf(deps) {
    if (singleton === undefined) {
        singleton = createModelDownloader({
            vectors: deps.search,
            ...(deps.factAudit === undefined ? {} : { factAudit: deps.factAudit }),
        });
        singleton.restore();
    }
    return singleton;
}
export function clearDownloadTask(kind, deps) {
    return downloaderOf(deps).clear(kind);
}
function catalogView() {
    const out = { configured: downloadConfigured() };
    for (const kind of MODEL_KINDS) {
        const rel = MODEL_RELEASES[kind];
        const source = downloadSourceOf(kind);
        out[kind] = {
            kind,
            id: rel.id,
            label: rel.label,
            version: rel.version,
            provider: rel.provider,
            billing: rel.billing,
            privacy: rel.privacy,
            installedBytes: rel.installedBytes,
            zipBytes: rel.zip.bytes,
            zipName: rel.zip.name,
            downloadable: source !== 'none',
            source,
            sources: downloadPlansOf(rel).map((plan) => ({ id: plan.id, label: plan.label, kind: plan.kind })),
            files: rel.files.map((file) => ({ name: file.name, bytes: file.bytes })),
        };
    }
    return out;
}
export async function handleModelKinds(req, res, path, deps, downloader) {
    if (path === `${API_PREFIX}/model/assets`) {
        const assets = deps.modelAssets ?? createModelAssets({
            vectors: deps.search,
            ...(deps.factAudit === undefined ? {} : { factAudit: deps.factAudit }),
        });
        const engine = downloader ?? downloaderOf(deps);
        const installed = assets.status();
        const downloads = engine.status();
        for (const kind of MODEL_KINDS) {
            const task = downloads[kind];
            if (task === undefined)
                continue;
            const model = installed[kind];
            const built = model !== undefined && (model.state === 'ready' || model.state === 'idle');
            if (built && (task.state === 'failed' || task.state === 'cancelled' || task.state === 'paused'))
                delete downloads[kind];
        }
        sendJson(res, 200, {
            ok: true,
            root: modelDir(),
            configured: downloadConfigured(),
            installed,
            catalog: catalogView(),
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
        const kind = typeof body === 'object' && body !== null ? body['kind'] : undefined;
        if (kind !== 'vector' && kind !== 'fact') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-model-kind', message: 'kind 必须是 vector 或 fact' } });
            return true;
        }
        const rawSource = typeof body === 'object' && body !== null ? body['source'] : undefined;
        if (rawSource !== undefined && typeof rawSource !== 'string') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-source', message: 'source 必须是字符串' } });
            return true;
        }
        const engine = downloader ?? downloaderOf(deps);
        if (path.endsWith('/cancel')) {
            sendJson(res, 200, { ok: true, cancelled: engine.cancel(kind) });
            return true;
        }
        const result = await engine.start(kind, rawSource);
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
