import { createModelAssets } from '../../memory/model_assets.js';
import { releaseOf } from '../../memory/model_files.js';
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
    const activeSourceId = deps.search.activeSourceId;
    const assets = deps.modelAssets ?? createModelAssets({
        vectors: deps.search,
        ...(deps.factAudit === undefined ? {} : { factAudit: deps.factAudit }),
        ...(activeSourceId === undefined ? {} : { activeSourceId: () => activeSourceId() }),
    });
    let target = 'custom';
    if (kind === 'vector') {
        const queryTarget = new URLSearchParams(req.url?.split('?')[1] ?? '').get('target');
        if (queryTarget === 'released' || queryTarget === 'custom')
            target = queryTarget;
    }
    const body = await readBinaryBody(req, MAX_UPLOAD_BYTES);
    if (!body.ok) {
        sendJson(res, 413, { ok: false, error: { code: 'body-too-large', message: '模型 zip 超过 700MB' } });
        return true;
    }
    const result = await assets.install(kind, body.bytes, kind === 'vector' ? target : 'released');
    if (!result.ok) {
        sendJson(res, 400, { ok: false, error: { code: 'model-install-failed', message: result.error } });
        return true;
    }
    clearDownload?.(kind);
    const releaseId = result.status.releaseId;
    const label = kind === 'vector' && releaseId !== undefined && releaseId !== 'custom'
        ? releaseOf('vector', releaseId)?.label ?? releaseId
        : undefined;
    sendJson(res, 200, {
        ok: true,
        kind,
        target: kind === 'vector' ? (result.status.slot ?? target) : undefined,
        releaseId: kind === 'vector' ? releaseId : undefined,
        label,
        status: result.status,
        search: deps.search.status(),
        factCheckStatus: deps.factAudit?.status(),
    });
    return true;
}
