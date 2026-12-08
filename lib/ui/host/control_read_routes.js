import { API_PREFIX, sendJson } from './http.js';
export function handleControlRead(path, res, deps) {
    if (path === `${API_PREFIX}/control/manifest`) {
        if (deps.control === undefined) {
            sendJson(res, 503, { ok: false, error: { code: 'control-unavailable' } });
            return true;
        }
        sendJson(res, 200, { ok: true, manifest: deps.control.manifest() });
        return true;
    }
    return false;
}
