export function toStoredAttachment(meta) {
    const kind = meta.mime.startsWith('image/')
        ? 'image'
        : meta.mime.startsWith('text/') || meta.mime === 'application/json'
            ? 'text'
            : 'file';
    return {
        id: meta.id,
        name: meta.name,
        mime: meta.mime,
        bytes: meta.bytes,
        kind,
        ...(meta.caption === undefined ? {} : { caption: meta.caption }),
        ...(meta.learned === undefined ? {} : { learned: meta.learned }),
    };
}
export function attachmentUrl(id, prefix = '/api/dsh-an-persona') {
    return `${prefix}/files/${id}`;
}
export function parseStoredAttachments(raw) {
    if (!Array.isArray(raw))
        return [];
    const out = [];
    for (const item of raw) {
        if (typeof item !== 'object' || item === null)
            return [];
        const row = item;
        const id = row['id'];
        if (typeof id !== 'string' || !/^[0-9a-f]{64}$/u.test(id))
            return [];
        const kind = row['kind'];
        if (kind !== 'image' && kind !== 'text' && kind !== 'file')
            return [];
        const bytes = row['bytes'];
        out.push({
            id,
            name: typeof row['name'] === 'string' ? row['name'].slice(0, 200) : '附件',
            mime: typeof row['mime'] === 'string' ? row['mime'] : 'application/octet-stream',
            bytes: typeof bytes === 'number' && Number.isFinite(bytes) ? bytes : 0,
            kind,
            ...(typeof row['caption'] === 'string' && row['caption'] !== '' ? { caption: row['caption'] } : {}),
        });
    }
    return out;
}
export const MAX_ATTACHMENTS = 4;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_TEXT_CHARS = 60_000;
function dataUrlBytes(dataUrl) {
    const comma = dataUrl.indexOf(',');
    const body = comma < 0 ? dataUrl : dataUrl.slice(comma + 1);
    const clean = body.replace(/=+$/u, '');
    return Math.floor(clean.length * 3 / 4);
}
const IMAGE_MIME_ALIAS = {
    'image/jpg': 'image/jpeg',
    'image/pjpeg': 'image/jpeg',
    'image/x-png': 'image/png',
    'image/jpe': 'image/jpeg',
};
const TEXT_MIME = /^text\/|^application\/(?:json|xml|javascript|typescript|x-sh|a-yaml|yaml)/iu;
const TEXT_EXT = /\.(?:txt|md|markdown|json|jsonl|csv|tsv|xml|ya?ml|log|ini|toml|conf|cfg|js|jsx|ts|tsx|mjs|cjs|py|rb|go|rs|java|c|h|cpp|hpp|css|scss|html?|sql|sh|bat|ps1|diff|patch)$/iu;
export function isTextFile(name, mime) {
    return TEXT_MIME.test(mime) || TEXT_EXT.test(name);
}
export function parseAttachments(raw, options) {
    const maxImageBytes = options?.maxImageBytes ?? MAX_IMAGE_BYTES;
    if (raw === undefined || raw === null)
        return { ok: true, value: [] };
    if (!Array.isArray(raw))
        return { ok: false, reason: 'bad-attachments' };
    if (raw.length > MAX_ATTACHMENTS)
        return { ok: false, reason: 'too-many-attachments' };
    const out = [];
    for (const item of raw) {
        if (typeof item !== 'object' || item === null)
            return { ok: false, reason: 'bad-attachment' };
        const row = item;
        const kind = row['kind'];
        const name = typeof row['name'] === 'string' ? row['name'].slice(0, 200) : '附件';
        const mime = typeof row['mime'] === 'string' ? row['mime'] : '';
        if (kind === 'image') {
            const dataUrl = row['dataUrl'];
            const declared = typeof dataUrl === 'string'
                ? /^data:(image\/[^;]+);base64,/iu.exec(dataUrl)?.[1]
                : undefined;
            if (typeof dataUrl !== 'string' || declared === undefined) {
                return { ok: false, reason: 'bad-image-data' };
            }
            if (dataUrlBytes(dataUrl) > maxImageBytes)
                return { ok: false, reason: 'image-too-large' };
            const normalize = declared.toLowerCase();
            out.push({ kind: 'image', mime: IMAGE_MIME_ALIAS[normalize] ?? declared, dataUrl, name });
        }
        else if (kind === 'text') {
            const text = row['text'];
            if (typeof text !== 'string' || text.length > MAX_TEXT_CHARS) {
                return { ok: false, reason: 'bad-text-attachment' };
            }
            if (!TEXT_MIME.test(mime) && !TEXT_EXT.test(name)) {
                return { ok: false, reason: 'unsupported-text-type' };
            }
            out.push({ kind: 'text', mime, text, name });
        }
        else {
            return { ok: false, reason: 'bad-attachment-kind' };
        }
    }
    return { ok: true, value: out };
}
export function toPromptAttachments(client, admittedImages) {
    const out = [];
    let next = 0;
    for (const item of client) {
        if (item.kind === 'text') {
            out.push({ kind: 'text', name: item.name, text: item.text });
            continue;
        }
        const ref = admittedImages[next];
        if (ref === undefined)
            throw new Error('missing-admitted-image');
        next += 1;
        out.push({ kind: 'image', name: item.name, ref });
    }
    if (next !== admittedImages.length)
        throw new Error('extra-admitted-image');
    return out;
}
const ERROR_HINTS = {
    'bad-attachments': '附件列表格式不对，请重新选一次。',
    'too-many-attachments': `一次最多带 ${MAX_ATTACHMENTS} 个附件，请少选几个再发。`,
    'bad-attachment': '有一条附件读不出来，请重新选一次。',
    'bad-image-data': '图片数据不完整，请重新选一次。',
    'image-too-large': '图片太大，请压缩后再发（超过单图大小上限，可在设置里调高）。',
    'bad-text-attachment': '文本文件读不出来或太长，请换个文件试试。',
    'unsupported-text-type': '这类文件还读不成文字，请换成文本文件或图片。',
    'bad-attachment-kind': '有不支持的附件类型，请重新选一次。',
    'attachment-unavailable': '当前 DSH 没有提供图片上传通道，图片没能送出。请升级 DSH 或改发文字。',
    TOO_MANY_IMAGES: '这次图片太多，DSH 拒收了，请少选几张再发。',
    IMAGES_TOO_LARGE: '图片加起来超过 DSH 的限制，请换小一点的图。',
    UNSUPPORTED_IMAGE_TYPE: '这种图片格式 DSH 收不了，请换成 PNG / JPEG / WebP / GIF。',
    INVALID_IMAGE_BASE64: '图片数据损坏，请重新选一次。',
    INVALID_IMAGE: '这张图 DSH 读不出来，请换一张试试。',
    IMAGE_TYPE_MISMATCH: '图片内容和格式对不上，请重新导出后再发。',
    IMAGE_TOO_LARGE: '单张图片太大，请压缩后再发。',
    IMAGE_TOO_MANY_PIXELS: '图片像素太多，请缩小尺寸后再发。',
    IMAGE_DIMENSION_TOO_LARGE: '图片边长太大，请缩小尺寸后再发。',
    ATTACHMENT_WRITE_FAILED: '图片存进 DSH 时失败了，请稍后再试；文字消息不受影响。',
    ATTACHMENT_PROJECTION_UNSUPPORTED: '当前 DSH 不能把图片转成模型输入，请换支持看图的模型。',
};
export function attachmentErrorMessage(code, detail) {
    const hint = ERROR_HINTS[code];
    if (hint !== undefined)
        return hint;
    return detail === undefined || detail.trim() === ''
        ? `附件没能送出（${code}）。`
        : detail;
}
