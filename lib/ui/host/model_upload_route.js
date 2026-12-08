import { createModelAssets } from '../../memory/model_assets.js';
import { API_PREFIX, readBinaryBody, sendJson } from './http.js';
const MAX_UPLOAD_BYTES = 700 * 1024 * 1024;
export async function handleModelUpload(req, res, path, deps, clearDownload) {
    let kind;
    if (path === `${API_PREFIX}/model/upload/vector`)
        kind = 'vector';
    else if (path === `${API_PREFIX}/model/upload/fact`)
        kind = 'fact';
    else
        return false;
    const assets = deps.modelAssets ?? createModelAssets({
        vectors: deps.search,
        ...(deps.factAudit === undefined ? {} : { factAudit: deps.factAudit }),
    });
    const body = await readBinaryBody(req, MAX_UPLOAD_BYTES);
    if (!body.ok) {
        sendJson(res, 413, { ok: false, error: { code: 'body-too-large', message: '模型 zip 超过 700MB' } });
        return true;
    }
    const result = await assets.install(kind, body.bytes);
    if (!result.ok) {
        sendJson(res, 400, { ok: false, error: { code: 'model-install-failed', message: result.error } });
        return true;
    }
    clearDownload?.(kind);
    sendJson(res, 200, {
        ok: true,
        kind,
        status: result.status,
        search: deps.search.status(),
        factCheckStatus: deps.factAudit?.status(),
    });
    if (kind === 'vector') {
        void Promise.resolve()
            .then(() => deps.search.rebuild())
            .catch(() => undefined);
    }
    return true;
}
