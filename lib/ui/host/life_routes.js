import { API_PREFIX, readJsonBody, sendJson } from './http.js';
function asRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value
        : {};
}
async function readSmall(req, res) {
    try {
        return asRecord(await readJsonBody(req, 8 * 1024));
    }
    catch (error) {
        sendJson(res, 400, {
            ok: false,
            error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) },
        });
        return undefined;
    }
}
function textOf(body) {
    return typeof body['text'] === 'string' ? body['text'].trim() : '';
}
export function handleLifeRead(res, deps) {
    sendJson(res, 200, { ok: true, settings: deps.lifeSettings?.current(), stats: deps.life?.stats() });
    return true;
}
export async function handleLifeWrite(path, req, res, deps) {
    if (!path.startsWith(`${API_PREFIX}/life/`))
        return false;
    if (path === `${API_PREFIX}/life/settings`) {
        const store = deps.lifeSettings;
        if (store === undefined) {
            sendJson(res, 503, { ok: false, error: { code: 'life-settings-unavailable' } });
            return true;
        }
        const body = await readSmall(req, res);
        if (body === undefined)
            return true;
        const result = store.save(body);
        if (!result.ok) {
            sendJson(res, 400, { ok: false, error: { code: result.error ?? 'life-settings-failed' } });
            return true;
        }
        sendJson(res, 200, { ok: true, life: result.settings });
        return true;
    }
    if (path === `${API_PREFIX}/life/dry-run`) {
        if (deps.life === undefined) {
            sendJson(res, 503, { ok: false, error: { code: 'life-unavailable' } });
            return true;
        }
        sendJson(res, 200, { ok: true, dryRun: deps.life.dryRun(), stats: deps.life.stats() });
        return true;
    }
    if (path === `${API_PREFIX}/life/shift`) {
        if (deps.life === undefined) {
            sendJson(res, 503, { ok: false, error: { code: 'life-unavailable' } });
            return true;
        }
        const body = await readSmall(req, res);
        if (body === undefined)
            return true;
        const text = textOf(body);
        if (text === '') {
            sendJson(res, 400, { ok: false, error: { code: 'empty-text' } });
            return true;
        }
        const shifted = deps.life.shift(text);
        sendJson(res, shifted ? 200 : 400, {
            ok: shifted,
            ...(shifted ? {} : { error: { code: 'shift-rejected' } }),
            stats: deps.life.stats(),
        });
        return true;
    }
    if (path === `${API_PREFIX}/life/drop`) {
        if (deps.life === undefined) {
            sendJson(res, 503, { ok: false, error: { code: 'life-unavailable' } });
            return true;
        }
        const body = await readSmall(req, res);
        if (body === undefined)
            return true;
        const id = typeof body['id'] === 'string' ? body['id'].trim() : '';
        if (id === '') {
            sendJson(res, 400, { ok: false, error: { code: 'empty-id' } });
            return true;
        }
        const dropped = deps.life.dropQueue(id);
        sendJson(res, dropped ? 200 : 404, {
            ok: dropped,
            ...(dropped ? {} : { error: { code: 'queue-item-not-found' } }),
            stats: deps.life.stats(),
        });
        return true;
    }
    if (path === `${API_PREFIX}/life/note`) {
        if (deps.life === undefined) {
            sendJson(res, 503, { ok: false, error: { code: 'life-unavailable' } });
            return true;
        }
        const body = await readSmall(req, res);
        if (body === undefined)
            return true;
        const text = textOf(body);
        if (text === '') {
            sendJson(res, 400, { ok: false, error: { code: 'empty-text' } });
            return true;
        }
        const before = deps.life.stats().state?.queue.length ?? 0;
        deps.life.noteInterrupt(text);
        const stats = deps.life.stats();
        const accepted = (stats.state?.queue.length ?? 0) > before;
        sendJson(res, accepted ? 200 : 400, {
            ok: accepted,
            ...(accepted ? {} : { error: { code: 'note-rejected' } }),
            stats,
        });
        return true;
    }
    return false;
}
