import { API_PREFIX, sendJson } from './http.js';
import { DbBrowseError, defaultBrowseLimit } from '../../memory/db/browse.js';
function messageOf(error) {
    return error instanceof Error ? error.message : String(error);
}
function intOf(raw, fallback, min, max) {
    if (raw === null || raw === '')
        return fallback;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed))
        return fallback;
    return Math.min(max, Math.max(min, parsed));
}
function errorOf(error) {
    if (error instanceof DbBrowseError) {
        return {
            code: error.code,
            message: error.message,
            status: error.code.startsWith('bad-') ? 400 : 500,
        };
    }
    return { code: 'db-query-failed', message: messageOf(error), status: 500 };
}
export async function handleDbRead(path, url, res, deps) {
    const prefix = `${API_PREFIX}/db/`;
    if (!path.startsWith(prefix))
        return false;
    const api = deps.dbBrowse;
    if (api === undefined) {
        sendJson(res, 503, { ok: false, error: { code: 'db-unavailable', message: 'persona.db 未打开' } });
        return true;
    }
    try {
        if (path === `${prefix}tables`) {
            sendJson(res, 200, { ok: true, ...(await api.tables()) });
            return true;
        }
        if (path === `${prefix}rows`) {
            sendJson(res, 200, {
                ok: true,
                ...(await api.rows({
                    table: url.searchParams.get('table') ?? '',
                    limit: defaultBrowseLimit(url.searchParams.get('limit') === null
                        ? undefined
                        : Number.parseInt(url.searchParams.get('limit'), 10)),
                    ...(url.searchParams.get('cursor') === null ? {} : { cursor: url.searchParams.get('cursor') }),
                    ...(url.searchParams.get('q') === null ? {} : { q: url.searchParams.get('q') }),
                    ...(url.searchParams.get('col') === null ? {} : { col: url.searchParams.get('col') }),
                })),
            });
            return true;
        }
        if (path === `${prefix}search`) {
            sendJson(res, 200, {
                ok: true,
                ...(await api.search(url.searchParams.get('q') ?? '', intOf(url.searchParams.get('limit'), 40, 1, 60))),
            });
            return true;
        }
        sendJson(res, 404, { ok: false, error: { code: 'not-found', message: path } });
        return true;
    }
    catch (error) {
        const mapped = errorOf(error);
        sendJson(res, mapped.status, { ok: false, error: { code: mapped.code, message: mapped.message } });
        return true;
    }
}
