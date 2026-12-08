import { API_PREFIX, readJsonBody, sendJson } from './http.js';
import { handlePickDir } from './dir_picker.js';
const BODY_LIMIT = 16 * 1024;
async function readBody(req, res) {
    try {
        const body = await readJsonBody(req, BODY_LIMIT);
        return typeof body === 'object' && body !== null ? body : {};
    }
    catch (error) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
        return undefined;
    }
}
function textOf(body, key) {
    return typeof body[key] === 'string' ? String(body[key]).trim() : '';
}
export async function handleTicWrite(path, req, res, deps) {
    const isToggle = path === `${API_PREFIX}/tic`;
    const isLearn = path === `${API_PREFIX}/tic/learn`;
    const isFolder = path === `${API_PREFIX}/tic/folder`;
    const isPick = path === `${API_PREFIX}/tic/folder/pick`;
    const isRemove = path === `${API_PREFIX}/tic/remove`;
    const isRollback = path === `${API_PREFIX}/tic/rollback`;
    if (!isToggle && !isLearn && !isFolder && !isPick && !isRemove && !isRollback)
        return false;
    if (deps.tic === undefined || deps.ticSettings === undefined) {
        sendJson(res, 503, { ok: false, error: { code: 'tic-unavailable', message: '这条线没有口头禅学习器' } });
        return true;
    }
    if (isPick) {
        await handlePickDir(res, deps, '选择口头禅学习文件夹');
        return true;
    }
    if (isToggle) {
        const body = await readBody(req, res);
        if (body === undefined)
            return true;
        const saved = deps.ticSettings.save(body);
        if (!saved.ok) {
            sendJson(res, 400, { ok: false, error: { code: saved.error ?? 'no-change' } });
            return true;
        }
        sendJson(res, 200, { ok: true, tic: saved.settings });
        return true;
    }
    if (isRemove) {
        const body = await readBody(req, res);
        if (body === undefined)
            return true;
        const text = textOf(body, 'text');
        if (text === '') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-text' } });
            return true;
        }
        const removed = deps.tic.remove(text);
        sendJson(res, removed.ok ? 200 : 404, removed.ok ? { ok: true } : { ok: false, error: { code: removed.error } });
        return true;
    }
    if (isRollback) {
        const body = await readBody(req, res);
        if (body === undefined)
            return true;
        const version = typeof body['version'] === 'number' && Number.isFinite(body['version'])
            ? Math.round(body['version'])
            : 0;
        if (version <= 0) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-version' } });
            return true;
        }
        const rolled = deps.tic.rollback(version);
        sendJson(res, rolled.ok ? 200 : 404, rolled.ok
            ? { ok: true, version: rolled.version, entries: rolled.entries }
            : { ok: false, error: { code: rolled.error } });
        return true;
    }
    const body = await readBody(req, res);
    if (body === undefined)
        return true;
    const voice = textOf(body, 'voice');
    if (isFolder) {
        const folder = textOf(body, 'path');
        if (folder === '') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-folder', message: '没有选文件夹' } });
            return true;
        }
        const outcome = await deps.tic.learnFolder(folder, voice === '' ? undefined : voice, 'user');
        if (!outcome.ok) {
            sendJson(res, 400, { ok: false, error: { code: outcome.code, message: outcome.message } });
            return true;
        }
        sendJson(res, 200, {
            ok: true,
            learned: outcome.entries,
            scanned: outcome.scanned,
            skipped: outcome.skipped,
            selected: outcome.selected,
        });
        return true;
    }
    const text = textOf(body, 'text');
    const search = textOf(body, 'search');
    const url = textOf(body, 'url');
    const sourceName = textOf(body, 'sourceName');
    if (text === '' && search === '' && url === '') {
        sendJson(res, 400, { ok: false, error: { code: 'empty-text', message: '没有可学的正文或关键词' } });
        return true;
    }
    const outcome = await deps.tic.learn({
        ...(text === '' ? {} : { text }),
        ...(search === '' ? {} : { search }),
        ...(url === '' ? {} : { url }),
        ...(voice === '' ? {} : { voice }),
        ...(sourceName === '' ? {} : { sourceName }),
        origin: 'user',
    });
    if (!outcome.ok) {
        sendJson(res, 400, { ok: false, error: { code: outcome.code, message: outcome.message } });
        return true;
    }
    sendJson(res, 200, { ok: true, learned: outcome.entries, skipped: outcome.skipped });
    return true;
}
