import { parseVersion } from '../../core/update_contract.js';
import { readJsonBody, sendJson } from './http.js';
function unknown(local) {
    return {
        state: 'unknown',
        local,
        latest: null,
        url: null,
        checkedAt: null,
        checking: false,
        dismissed: false,
    };
}
export function updateRead(deps) {
    return async (_req, res, ctx) => {
        const force = ctx.url.searchParams.get('refresh') === '1';
        const status = deps.update === undefined ? unknown(deps.version) : await deps.update.check(force);
        sendJson(res, 200, { ok: true, ...status });
        return true;
    };
}
export function updateNotesRead(deps) {
    return async (_req, res, ctx) => {
        const version = (ctx.url.searchParams.get('version') ?? '').trim();
        if (version === '' || parseVersion(version) === null) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-version', message: 'version 必须是 X.Y.Z' } });
            return true;
        }
        const notes = deps.update === undefined
            ? { version, notes: null, url: null }
            : await deps.update.getNotes(version);
        sendJson(res, 200, { ok: true, ...notes });
        return true;
    };
}
export function updateDismiss(deps) {
    return async (req, res) => {
        let body;
        try {
            body = await readJsonBody(req, 4096);
        }
        catch (error) {
            sendJson(res, 400, {
                ok: false,
                error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) },
            });
            return true;
        }
        const record = typeof body === 'object' && body !== null && !Array.isArray(body)
            ? body
            : {};
        const raw = typeof record['version'] === 'string' ? record['version'].trim() : '';
        if (raw !== '' && parseVersion(raw) === null) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-version', message: 'version 必须是 X.Y.Z' } });
            return true;
        }
        const status = deps.update === undefined ? unknown(deps.version) : deps.update.dismiss(raw);
        sendJson(res, 200, { ok: true, ...status });
        return true;
    };
}
