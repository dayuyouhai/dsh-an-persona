import { API_PREFIX, readJsonBody, sendJson } from './http.js';
export async function handleGrowth(path, req, res, deps) {
    const removing = path === `${API_PREFIX}/persona/growth/remove`;
    const rollingBack = path === `${API_PREFIX}/persona/growth/rollback`;
    const keeping = path === `${API_PREFIX}/persona/observation/keep`;
    const rejecting = path === `${API_PREFIX}/persona/observation/reject`;
    if (!removing && !rollingBack && !keeping && !rejecting)
        return false;
    let body;
    try {
        body = await readJsonBody(req, 1024);
    }
    catch (error) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
        return true;
    }
    const text = typeof body.text === 'string'
        ? body.text.trim()
        : '';
    if (removing) {
        if (text === '')
            return bad(res, 'text-required', '需要要去除的那条设定文本');
        const result = deps.persona.removeGrowth(text);
        if (!result.ok)
            return bad(res, result.error === 'not-found' ? 'not-found' : 'remove-failed', result.error);
        sendJson(res, 200, { ok: true });
        return true;
    }
    if (keeping || rejecting) {
        if (text === '')
            return bad(res, 'text-required', keeping ? '需要要保留的那条观察态' : '需要要去除的那条观察态');
        const result = keeping ? deps.observation.keep(text) : deps.observation.reject(text);
        if (!result.ok) {
            if (result.error === 'full')
                return bad(res, 'growth-full', '长期态已经长满，先去除一条，或等她收回一条再保留');
            return bad(res, result.error === 'not-found' ? 'not-found' : keeping ? 'keep-failed' : 'reject-failed', result.error);
        }
        sendJson(res, 200, { ok: true });
        return true;
    }
    const raw = body.version;
    const version = typeof raw === 'number' ? raw : Number.parseInt(typeof raw === 'string' ? raw : '', 10);
    if (!Number.isInteger(version) || version <= 0)
        return bad(res, 'bad-version', 'version 必须是正整数');
    const result = deps.persona.rollbackGrowth(version);
    if (!result.ok)
        return bad(res, result.error === 'no-snapshot' ? 'no-snapshot' : 'rollback-failed', result.error);
    sendJson(res, 200, { ok: true, version: result.version, entries: result.entries });
    return true;
}
function bad(res, code, message) {
    sendJson(res, 400, { ok: false, error: { code, message } });
    return true;
}
