import { API_PREFIX, decodeHeaderText, headerOf, readBinaryBody, readJsonBody, sendJson } from './http.js';
import { handlePickDir } from './dir_picker.js';
import { MAX_FILE_BYTES } from '../../memory/attachment_files.js';
const LEARN_BODY_LIMIT = 24 * 1024;
export async function handleLearnWrite(path, req, res, deps) {
    const isLearn = path === `${API_PREFIX}/learn`;
    const isUpload = path === `${API_PREFIX}/learn/upload`;
    const isAuto = path === `${API_PREFIX}/learn/auto`;
    const isRemove = path === `${API_PREFIX}/learn/remove`;
    const isFolder = path === `${API_PREFIX}/learn/folder`;
    const isPick = path === `${API_PREFIX}/learn/folder/pick`;
    if (!isLearn && !isUpload && !isAuto && !isRemove && !isFolder && !isPick)
        return false;
    if (isPick) {
        await handlePickDir(res, deps, '选择学习文件夹');
        return true;
    }
    if (isUpload) {
        const body = await readBinaryBody(req, MAX_FILE_BYTES);
        if (!body.ok) {
            sendJson(res, 413, { ok: false, error: { code: 'file-too-large', message: `这个文件超过 ${Math.round(MAX_FILE_BYTES / 1048576)}MB，学不了` } });
            return true;
        }
        const name = decodeHeaderText(headerOf(req, 'x-file-name')) ?? '附件';
        const mime = decodeHeaderText(headerOf(req, 'x-file-mime')) ?? 'application/octet-stream';
        const outcome = await deps.learn.learnNow({ upload: { name, mime, bytes: body.bytes } });
        if (!outcome.ok) {
            sendJson(res, 400, { ok: false, error: { code: outcome.code, message: outcome.message } });
            return true;
        }
        sendJson(res, 200, { ok: true, learned: outcome.entries });
        return true;
    }
    const readSmall = async (limit) => {
        try {
            const body = await readJsonBody(req, limit);
            return typeof body === 'object' && body !== null ? body : {};
        }
        catch (error) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
            return undefined;
        }
    };
    if (isAuto) {
        const body = await readSmall(8 * 1024);
        if (body === undefined)
            return true;
        const saved = deps.learnAuto.save(body);
        if (!saved.ok) {
            sendJson(res, 400, { ok: false, error: { code: saved.error ?? 'no-valid-field' } });
            return true;
        }
        sendJson(res, 200, { ok: true, auto: saved.settings, status: deps.learnAuto.status() });
        return true;
    }
    if (isFolder) {
        const body = await readSmall(8 * 1024);
        if (body === undefined)
            return true;
        const folder = typeof body['path'] === 'string' ? body['path'].trim() : '';
        if (folder === '') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-folder', message: '没有选文件夹' } });
            return true;
        }
        const outcome = await deps.learn.learnFolder(folder);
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
    if (path === `${API_PREFIX}/learn/remove`) {
        const body = await readSmall(4 * 1024);
        if (body === undefined)
            return true;
        const id = body['id'];
        if (typeof id !== 'string' || id.trim() === '') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-id' } });
            return true;
        }
        const removed = deps.learn.remove(id.trim());
        sendJson(res, removed ? 200 : 404, removed ? { ok: true, id } : { ok: false, error: { code: 'not-found' } });
        return true;
    }
    const body = await readSmall(LEARN_BODY_LIMIT);
    if (body === undefined)
        return true;
    const url = typeof body['url'] === 'string' ? body['url'].trim() : '';
    const text = typeof body['text'] === 'string' ? body['text'].trim() : '';
    const file = typeof body['file'] === 'string' ? body['file'].trim() : '';
    const search = typeof body['search'] === 'string' ? body['search'].trim() : '';
    if (url === '' && text === '' && file === '' && search === '') {
        sendJson(res, 400, { ok: false, error: { code: 'empty-text' } });
        return true;
    }
    const outcome = await deps.learn.learnNow({
        ...(url === '' ? {} : { url }),
        ...(text === '' ? {} : { text }),
        ...(file === '' ? {} : { file }),
        ...(search === '' ? {} : { search }),
    });
    if (!outcome.ok) {
        sendJson(res, 400, { ok: false, error: { code: outcome.code, message: outcome.message } });
        return true;
    }
    sendJson(res, 200, { ok: true, learned: outcome.entries });
    return true;
}
