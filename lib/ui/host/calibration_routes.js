import { API_PREFIX, readJsonBody, sendJson } from './http.js';
const BASE = `${API_PREFIX}/fact-audit/calibration`;
function unavailable(res) {
    sendJson(res, 501, { ok: false, error: { code: 'calibration-unavailable', message: '校准卡未接线（数据库未打开）' } });
}
function bodyRecord(raw) {
    return typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {};
}
export async function handleCalibration(req, res, path, method, calibration) {
    if (path !== BASE && !path.startsWith(`${BASE}/`))
        return false;
    if (calibration === undefined) {
        unavailable(res);
        return true;
    }
    if (path === BASE && method === 'GET') {
        sendJson(res, 200, { ok: true, ...calibration.view() });
        return true;
    }
    if (path === `${BASE}/config` && method === 'POST') {
        const body = bodyRecord(await readJsonBody(req, 4096));
        if (typeof body['enabled'] !== 'boolean') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-config', message: 'enabled 必须是布尔值' } });
            return true;
        }
        sendJson(res, 200, { ok: true, ...calibration.setEnabled(body['enabled']) });
        return true;
    }
    if (path === `${BASE}/backfill` && method === 'POST') {
        const body = bodyRecord(await readJsonBody(req, 4096));
        const action = body['action'];
        if (action !== 'start' && action !== 'pause' && action !== 'resume' && action !== 'reset') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-action', message: 'action 必须是 start/pause/resume/reset' } });
            return true;
        }
        const result = calibration.backfillControl(action);
        if (!result.ok) {
            const status = result.error === 'unavailable' ? 501 : result.error === 'busy' ? 409 : 400;
            const message = result.error === 'unavailable'
                ? '校准题历史补全未接线'
                : result.error === 'busy' ? '校准题补全正在运行' : '无法执行该补全动作';
            sendJson(res, status, { ok: false, error: { code: result.error ?? 'bad-action', message } });
            return true;
        }
        sendJson(res, 200, { ok: true, ...result.view });
        return true;
    }
    if (path === `${BASE}/answer` && method === 'POST') {
        const body = bodyRecord(await readJsonBody(req, 4096));
        const id = typeof body['id'] === 'string' ? body['id'] : '';
        if (id === '') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-answer', message: '缺少题目 id' } });
            return true;
        }
        const pickedKey = typeof body['pickedKey'] === 'string' ? body['pickedKey'] : undefined;
        const verdict = body['verdict'] === 'same' || body['verdict'] === 'diff' ? body['verdict'] : undefined;
        const result = calibration.answer({
            id,
            ...(pickedKey === undefined ? {} : { pickedKey }),
            ...(verdict === undefined ? {} : { verdict }),
        });
        if (!result.ok) {
            sendJson(res, result.error === 'stale-question' ? 409 : 400, {
                ok: false,
                error: { code: result.error ?? 'bad-answer', message: result.error === 'stale-question' ? '这道题已经答过或不在当前题池' : '这个选择不在这道题的选项里' },
            });
            return true;
        }
        sendJson(res, 200, { ok: true, ...result.view });
        return true;
    }
    if (path === `${BASE}/skip` && method === 'POST') {
        const body = bodyRecord(await readJsonBody(req, 4096));
        const id = typeof body['id'] === 'string' ? body['id'] : '';
        if (id === '') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-skip', message: '缺少题目 id' } });
            return true;
        }
        const result = calibration.skip(id);
        if (!result.ok) {
            sendJson(res, 409, { ok: false, error: { code: result.error ?? 'stale-question', message: '这道题已经答过或不在当前题池' } });
            return true;
        }
        sendJson(res, 200, { ok: true, ...result.view });
        return true;
    }
    sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: '校准卡支持 GET 取题、POST 作答/跳过/开关/补全' } });
    return true;
}
