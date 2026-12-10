import { API_PREFIX, readJsonBody, sendJson } from './http.js';
export async function handleMindWrite(path, req, res, deps) {
    const settling = path === `${API_PREFIX}/memory/mind/settle`;
    const promoting = path === `${API_PREFIX}/memory/mind/promote`;
    const keeping = path === `${API_PREFIX}/memory/mind/keep`;
    if (!settling && !promoting && !keeping)
        return false;
    let body;
    try {
        body = await readJsonBody(req, 4 * 1024);
    }
    catch (error) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
        return true;
    }
    const raw = body.text;
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (text === '') {
        sendJson(res, 400, { ok: false, error: { code: 'text-required', message: '需要这条念头的原文' } });
        return true;
    }
    if (settling) {
        const settled = deps.settleMind([text]);
        if (settled === 0) {
            sendJson(res, 400, { ok: false, error: { code: 'not-found', message: '没对上这条：可能已经沉底，或原文改过' } });
            return true;
        }
        sendJson(res, 200, { ok: true, settled });
        return true;
    }
    if (promoting) {
        const promoted = deps.promoteMind(text);
        if (promoted === undefined) {
            sendJson(res, 400, { ok: false, error: { code: 'not-found', message: '没对上这条：可能已经沉底、已是看法，或原文改过' } });
            return true;
        }
        sendJson(res, 200, { ok: true, ...promoted });
        return true;
    }
    const kept = deps.keepMind(text);
    if (!kept.ok) {
        const message = kept.code === 'full'
            ? '长期态已经长满，先去除一条再留'
            : '没对上这条：只有线索/看法能留作人格，碎片先升格';
        sendJson(res, 400, { ok: false, error: { code: kept.code, message } });
        return true;
    }
    sendJson(res, 200, { ok: true, truncated: kept.truncated });
    return true;
}
