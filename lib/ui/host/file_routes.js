import { toStoredAttachment } from '../../core/attachment.js';
export { toStoredAttachment };
import { isFileId, MAX_FILE_BYTES, textExcerpt } from '../../memory/attachment_files.js';
import { API_PREFIX, decodeHeaderText, headerOf, isAdmitted, readBinaryBody, sendJson } from './http.js';
const FILE_PATH = `${API_PREFIX}/files/`;
function sendBytes(res, bytes, mime, cache) {
    res.statusCode = 200;
    res.setHeader('content-type', mime);
    res.setHeader('cache-control', cache);
    res.setHeader('x-content-type-options', 'nosniff');
    res.end(bytes);
}
async function describeSafely(deps, bytes, mime, name) {
    if (deps.describe === undefined || !mime.startsWith('image/'))
        return undefined;
    try {
        const caption = await deps.describe(bytes, mime, name);
        const trimmed = caption?.trim() ?? '';
        return trimmed === '' ? undefined : trimmed;
    }
    catch {
        return undefined;
    }
}
export async function handleFiles(req, res, deps) {
    const rawPath = (req.url ?? '/').split('?')[0] ?? '/';
    const underFiles = rawPath === `${API_PREFIX}/files` || rawPath.startsWith(FILE_PATH);
    if (!underFiles)
        return false;
    const url = new URL(req.url ?? '/', 'http://persona.local');
    const path = rawPath;
    if (!isAdmitted(req, deps.hostAdmit)) {
        sendJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'cross-origin' } });
        return true;
    }
    const method = (req.method ?? 'GET').toUpperCase();
    if (path === `${API_PREFIX}/files/upload`) {
        if (method !== 'POST') {
            sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: method } });
            return true;
        }
        const body = await readBinaryBody(req, MAX_FILE_BYTES);
        if (!body.ok) {
            sendJson(res, 413, {
                ok: false,
                error: {
                    code: 'file-too-large',
                    message: `这个文件超过 ${Math.round(MAX_FILE_BYTES / 1048576)}MB，没有存档。聊天本身不受影响。`,
                },
            });
            return true;
        }
        const name = decodeHeaderText(headerOf(req, 'x-file-name')) ?? '附件';
        const mime = decodeHeaderText(headerOf(req, 'x-file-mime')) ?? 'application/octet-stream';
        try {
            const caption = await describeSafely(deps, body.bytes, mime, name);
            const excerpt = textExcerpt(body.bytes, mime, name);
            const meta = await deps.files.put({
                bytes: body.bytes,
                name,
                mime,
                ...(caption === undefined ? {} : { caption }),
                ...(excerpt === undefined ? {} : { excerpt }),
            });
            sendJson(res, 200, { ok: true, attachment: toStoredAttachment(meta) });
        }
        catch (error) {
            const code = error instanceof Error ? error.message : String(error);
            sendJson(res, 400, {
                ok: false,
                error: {
                    code,
                    message: code === 'empty-file' ? '这个文件是空的，没有存档。' : '文件存不下来，请稍后再试；聊天本身不受影响。',
                },
            });
        }
        return true;
    }
    if (path === `${API_PREFIX}/files/list`) {
        if (method !== 'GET') {
            sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: method } });
            return true;
        }
        const all = deps.files.list();
        sendJson(res, 200, {
            ok: true,
            root: deps.files.root,
            total: all.length,
            files: all.map((meta) => ({
                ...toStoredAttachment(meta),
                at: meta.at,
                path: meta.path,
                ...(meta.excerpt === undefined || meta.excerpt === '' ? {} : { excerpt: meta.excerpt }),
                ...(meta.context === undefined || meta.context === '' ? {} : { context: meta.context }),
                ...(meta.learned === undefined ? {} : { learned: meta.learned }),
            })).reverse(),
        });
        return true;
    }
    if (path === `${API_PREFIX}/files/open`) {
        if (method !== 'POST') {
            sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: method } });
            return true;
        }
        const id = url.searchParams.get('id') ?? '';
        const abs = isFileId(id) ? deps.files.absPath(id) : undefined;
        if (abs === undefined) {
            sendJson(res, 404, { ok: false, error: { code: 'file-missing', message: '这个附件不在了' } });
            return true;
        }
        const opened = deps.openPath(abs);
        sendJson(res, opened ? 200 : 500, opened
            ? { ok: true }
            : { ok: false, error: { code: 'open-failed', message: '系统没能打开这个文件' } });
        return true;
    }
    if (!path.startsWith(FILE_PATH)) {
        sendJson(res, 404, { ok: false, error: { code: 'not-found', message: path } });
        return true;
    }
    const id = path.slice(FILE_PATH.length);
    if (!isFileId(id)) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-file-id', message: '附件 id 不合法' } });
        return true;
    }
    const meta = deps.files.meta(id);
    if (meta === undefined) {
        sendJson(res, 404, { ok: false, error: { code: 'file-unknown', message: '这个附件没有存档记录' } });
        return true;
    }
    const bytes = await deps.files.read(id);
    if (bytes === undefined) {
        sendJson(res, 410, {
            ok: false,
            error: { code: 'file-gone', message: '这个附件的记录还在，但文件已经不在磁盘上了' },
        });
        return true;
    }
    const cache = 'public, max-age=31536000, immutable';
    sendBytes(res, bytes, meta.mime, cache);
    return true;
}
export function resolveStored(files, raw) {
    if (!Array.isArray(raw))
        return [];
    const out = [];
    for (const id of raw) {
        if (typeof id !== 'string')
            continue;
        const meta = files.meta(id);
        if (meta !== undefined)
            out.push(toStoredAttachment(meta));
    }
    return out;
}
export async function expandTextAttachments(files, stored, prompt) {
    if (!stored.some((item) => item.kind === 'text'))
        return [...prompt];
    const out = [];
    for (const item of prompt) {
        if (item.kind !== 'text') {
            out.push(item);
            continue;
        }
        const match = stored.find((candidate) => candidate.kind === 'text' && candidate.name === item.name);
        const bytes = match === undefined ? undefined : await files.read(match.id);
        if (bytes === undefined) {
            out.push(item);
            continue;
        }
        const full = Buffer.from(bytes).toString('utf8');
        out.push(full.length > item.text.length ? { kind: 'text', name: item.name, text: full } : item);
    }
    return out;
}
