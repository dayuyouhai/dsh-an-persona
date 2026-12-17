import { API_PREFIX, readJsonBody, sendJson } from './http.js';
export async function handleDayCuesWrite(req, res, path, method, deps) {
    if (path !== `${API_PREFIX}/memory/day-cues/run`)
        return false;
    if (method !== 'POST') {
        sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: '只支持 POST' } });
        return true;
    }
    if (deps.dayCues === undefined) {
        sendJson(res, 501, { ok: false, error: { code: 'day-cues-unavailable', message: '日段检索词自愈未接线' } });
        return true;
    }
    let raw;
    try {
        raw = await readJsonBody(req, 1024);
    }
    catch {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: '请求体不是有效 JSON 或超过 1KB' } });
        return true;
    }
    if (raw !== undefined && (typeof raw !== 'object' || raw === null || Array.isArray(raw))) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: '请求体必须是对象' } });
        return true;
    }
    const stop = raw !== undefined && raw['stop'] === true;
    const dayCues = deps.dayCues.run(stop);
    sendJson(res, 200, { ok: true, dayCues });
    return true;
}
