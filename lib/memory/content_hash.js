import { createHash } from 'node:crypto';
export function normalizedContentOf(text) {
    let normalized = text.trim();
    normalized = normalized.replace(/^生成图片：/u, '');
    normalized = normalized.replace(/^【提示词】\s*/u, '');
    normalized = normalized.replace(/\s+/gu, '');
    normalized = normalized.replace(/[「」“”"]/gu, '');
    return normalized;
}
export function contentHashOf(text) {
    return createHash('sha1').update(normalizedContentOf(text)).digest('hex').slice(0, 12);
}
