import { LEARN_ERROR } from '../core/learn.js';
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_CHARS = 60_000;
const TIMEOUT_MS = 20_000;
const ENTITIES = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    mdash: '—', ndash: '–', hellip: '…', middot: '·', bull: '•',
    ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', times: '×', divide: '÷',
};
function decodeEntities(value) {
    return value.replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]*);/giu, (whole, body) => {
        if (body.startsWith('#x') || body.startsWith('#X')) {
            const code = Number.parseInt(body.slice(2), 16);
            return Number.isFinite(code) ? String.fromCodePoint(Math.min(code, 0x10ffff)) : whole;
        }
        if (body.startsWith('#')) {
            const code = Number.parseInt(body.slice(1), 10);
            return Number.isFinite(code) ? String.fromCodePoint(Math.min(code, 0x10ffff)) : whole;
        }
        return ENTITIES[body.toLowerCase()] ?? whole;
    });
}
export function htmlToText(html) {
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/iu.exec(html);
    const title = decodeEntities(titleMatch?.[1] ?? '').replace(/\s+/gu, ' ').trim();
    const stripped = html
        .replace(/<!--[\s\S]*?-->/gu, ' ')
        .replace(/<(script|style|noscript|template|iframe|svg)\b[\s\S]*?<\/\1>/giu, ' ')
        .replace(/<br\s*\/?>/giu, '\n')
        .replace(/<\/(?:p|div|li|h[1-6]|tr|section|article|blockquote|pre)>/giu, '\n')
        .replace(/<[^>]*>/gu, ' ');
    const text = decodeEntities(stripped)
        .replace(/\u00a0/gu, ' ')
        .replace(/[ \t\f\v]+/gu, ' ')
        .replace(/\n[ \t]+/gu, '\n')
        .replace(/\n{3,}/gu, '\n\n')
        .trim();
    return { title, text };
}
function charsetOf(head, contentType) {
    const fromHeader = /charset=([\w-]+)/iu.exec(contentType ?? '')?.[1];
    const fromMeta = /<meta[^>]+charset=["']?([\w-]+)/iu.exec(head)?.[1] ??
        /<meta[^>]+content=["'][^"']*charset=([\w-]+)/iu.exec(head)?.[1];
    const name = (fromMeta ?? fromHeader ?? 'utf-8').toLowerCase();
    return name === 'gb2312' || name === 'gbk' ? 'gb18030' : name;
}
function decode(bytes, contentType) {
    const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 2048));
    try {
        return new TextDecoder(charsetOf(head, contentType)).decode(bytes);
    }
    catch {
        return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    }
}
export async function fetchPageText(raw, doFetch = fetch) {
    let url;
    try {
        url = new URL(raw.trim());
    }
    catch {
        return { error: LEARN_ERROR.badUrl, message: '地址不是合法 URL' };
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return { error: LEARN_ERROR.badUrl, message: '只支持 http/https 网页' };
    }
    if (url.username !== '' || url.password !== '') {
        return { error: LEARN_ERROR.badUrl, message: '地址里不要带账号密码' };
    }
    let response;
    try {
        response = await doFetch(url.toString(), {
            redirect: 'follow',
            signal: AbortSignal.timeout(TIMEOUT_MS),
            headers: {
                'user-agent': 'Mozilla/5.0 (compatible; dsh-persona-learn/1)',
                accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
            },
        });
    }
    catch (error) {
        return { error: LEARN_ERROR.fetchFailed, message: `抓取失败：${error instanceof Error ? error.message : String(error)}` };
    }
    if (!response.ok) {
        return { error: LEARN_ERROR.fetchFailed, message: `网页返回 ${response.status}` };
    }
    const contentType = response.headers.get('content-type');
    if (contentType !== null && !/^(?:text\/|application\/(?:xhtml|xml|json))/iu.test(contentType)) {
        return { error: LEARN_ERROR.fetchFailed, message: `不是网页正文（${contentType}）` };
    }
    let bytes;
    let truncated = false;
    try {
        const buffer = await response.arrayBuffer();
        bytes = new Uint8Array(buffer);
        if (bytes.byteLength > MAX_BYTES) {
            bytes = bytes.slice(0, MAX_BYTES);
            truncated = true;
        }
    }
    catch (error) {
        return { error: LEARN_ERROR.fetchFailed, message: `读取失败：${error instanceof Error ? error.message : String(error)}` };
    }
    const decoded = decode(bytes, contentType);
    const { title, text } = htmlToText(decoded);
    if (text.length < 80) {
        return { error: LEARN_ERROR.emptyPage, message: '页面正文抓不到（可能需要登录，或正文是脚本渲染的）' };
    }
    const clipped = text.length > MAX_CHARS;
    return {
        title: title === '' ? url.host : title,
        url: response.url === '' ? url.toString() : response.url,
        text: text.slice(0, MAX_CHARS),
        truncated: truncated || clipped,
    };
}
