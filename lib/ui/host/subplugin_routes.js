import { SUBPLUGIN_PACKAGE_MAX_BYTES } from '../../core/subplugin.js';
import { decodeHeaderText, headerOf, readBinaryBody, readJsonBody, sendJson } from './http.js';
const BODY_LIMIT = 32 * 1024;
function asRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value
        : {};
}
function messageOf(error) {
    return error instanceof Error ? error.message : String(error);
}
export function handleSubpluginRead(res, deps) {
    const api = deps.subplugins;
    if (api === undefined) {
        sendJson(res, 501, { ok: false, error: { code: 'subplugins-unavailable' } });
        return;
    }
    sendJson(res, 200, { ok: true, ...api.view() });
}
export async function handleSubpluginInstall(req, res, deps) {
    const api = deps.subplugins;
    if (api === undefined) {
        sendJson(res, 501, { ok: false, error: { code: 'subplugins-unavailable' } });
        return;
    }
    const body = await readBinaryBody(req, SUBPLUGIN_PACKAGE_MAX_BYTES);
    if (!body.ok) {
        sendJson(res, 400, { ok: false, error: { code: 'body-too-large' } });
        return;
    }
    const filename = decodeHeaderText(headerOf(req, 'x-file-name'));
    if (filename === undefined) {
        sendJson(res, 400, { ok: false, error: { code: 'missing-filename' } });
        return;
    }
    const result = await api.install({ filename, bytes: body.bytes });
    if (!result.ok) {
        sendJson(res, 400, { ok: false, error: { code: result.code } });
        return;
    }
    sendJson(res, 200, { ok: true, ...api.view() });
}
export async function handleSubpluginWrite(req, res, deps) {
    const api = deps.subplugins;
    if (api === undefined) {
        sendJson(res, 501, { ok: false, error: { code: 'subplugins-unavailable' } });
        return;
    }
    let body;
    try {
        body = await readJsonBody(req, BODY_LIMIT);
    }
    catch (error) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: messageOf(error) } });
        return;
    }
    const record = asRecord(body);
    const action = typeof record['action'] === 'string' ? record['action'] : '';
    if (action === 'qr-start') {
        const result = await api.qrStart(record['id']);
        sendJson(res, result.ok ? 200 : 400, result);
        return;
    }
    if (action === 'qr-poll') {
        const result = await api.qrPoll(record['id'], record['session']);
        sendJson(res, result.ok ? 200 : 400, result);
        return;
    }
    if (action === 'qr-cancel') {
        api.qrCancel(record['session']);
        sendJson(res, 200, { ok: true });
        return;
    }
    const result = action === 'merge-seconds'
        ? await api.setMergeSeconds(record['seconds'])
        : action === 'toggle'
            ? await api.toggle(record['id'], record['enabled'])
            : action === 'config'
                ? await api.configure(record['id'], record['config'])
                : action === 'reset'
                    ? await api.reset(record['id'])
                    : action === 'clear-account'
                        ? await api.clearAccount(record['id'])
                        : action === 'remove'
                            ? await api.remove(record['id'])
                            : { ok: false, code: 'bad-action' };
    if (!result.ok) {
        sendJson(res, 400, { ok: false, error: { code: result.code } });
        return;
    }
    sendJson(res, 200, { ok: true, ...api.view() });
}
