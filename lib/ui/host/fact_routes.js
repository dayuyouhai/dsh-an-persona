import { readJsonBody, sendJson } from './http.js';
function idFromPath(path, suffix) {
    const prefix = '/api/dsh-an-persona/facts/';
    if (!path.startsWith(prefix) || !path.endsWith(suffix))
        return '';
    return decodeURIComponent(path.slice(prefix.length, path.length - suffix.length)).trim();
}
async function bodyOf(req) {
    const body = await readJsonBody(req, 8 * 1024);
    return typeof body === 'object' && body !== null ? body : {};
}
export async function handleFactRevise(req, res, deps) {
    if (deps.factLedger === undefined) {
        sendJson(res, 501, { ok: false, error: { code: 'facts-unavailable', message: '事实台账未接线' } });
        return;
    }
    const id = idFromPath(new URL(req.url ?? '/', 'http://persona.local').pathname, '/revise');
    if (id === '') {
        sendJson(res, 404, { ok: false, error: { code: 'not-found' } });
        return;
    }
    let body;
    try {
        body = await bodyOf(req);
    }
    catch (error) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
        return;
    }
    const value = typeof body['value'] === 'string' ? body['value'].trim() : undefined;
    const statementId = typeof body['statementId'] === 'string' ? body['statementId'].trim() : undefined;
    const reason = typeof body['reason'] === 'string' ? body['reason'].trim() : undefined;
    const expr = typeof body['expr'] === 'object' && body['expr'] !== null ? body['expr'] : undefined;
    if (value === undefined && expr === undefined) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: 'value or expr required' } });
        return;
    }
    const result = deps.factLedger.revise(id, {
        ...(value === undefined ? {} : { value }),
        ...(expr === undefined ? {} : { expr }),
        ...(statementId === undefined || statementId === '' ? {} : { statementId }),
        ...(reason === undefined || reason === '' ? {} : { reason }),
    });
    if (result.ok) {
        sendJson(res, 200, { ok: true, fact: result.claim });
        return;
    }
    const status = result.error === 'fact-claim-not-found' ? 404 : 409;
    sendJson(res, status, { ok: false, error: { code: result.error } });
}
export async function handleFactRetract(req, res, deps) {
    if (deps.factLedger === undefined) {
        sendJson(res, 501, { ok: false, error: { code: 'facts-unavailable', message: '事实台账未接线' } });
        return;
    }
    const id = idFromPath(new URL(req.url ?? '/', 'http://persona.local').pathname, '/retract');
    if (id === '') {
        sendJson(res, 404, { ok: false, error: { code: 'not-found' } });
        return;
    }
    let body;
    try {
        body = await bodyOf(req);
    }
    catch (error) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
        return;
    }
    const reason = typeof body['reason'] === 'string' && body['reason'].trim() !== '' ? body['reason'].trim() : 'human_retracted';
    const result = deps.factLedger.retract(id, reason);
    if (result.ok) {
        sendJson(res, 200, { ok: true, fact: result.claim });
        return;
    }
    const status = result.error === 'fact-claim-not-found' ? 404 : 409;
    sendJson(res, status, { ok: false, error: { code: result.error } });
}
