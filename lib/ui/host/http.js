export const API_PREFIX = '/api/dsh-an-persona';
function firstHeader(value) {
    return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}
export function isSameOrigin(req) {
    const origin = firstHeader(req.headers['origin']);
    const host = firstHeader(req.headers['host']);
    const method = (req.method ?? 'GET').toUpperCase();
    const stateChanging = method !== 'GET' && method !== 'HEAD';
    if (origin === '')
        return stateChanging === false;
    if (origin === 'null')
        return false;
    if (host === '')
        return false;
    try {
        return new URL(origin).host === host;
    }
    catch {
        return false;
    }
}
const LOOPBACK_HOST = /^(?:127\.0\.0\.1|localhost|\[::1\]):(\d{1,5})$/i;
function isLoopbackHost(host) {
    const matched = LOOPBACK_HOST.exec(host.trim());
    if (matched === null)
        return false;
    const port = Number.parseInt(matched[1] ?? '', 10);
    return Number.isFinite(port) && port >= 1 && port <= 65535;
}
function hasHostSession(req) {
    const cookie = firstHeader(req.headers['cookie']);
    return /(?:^|;\s*)dsh-auth-[^=;]+=[^;]+/.test(cookie);
}
export function isAdmitted(req, hostAdmit) {
    const origin = firstHeader(req.headers['origin']);
    const method = (req.method ?? 'GET').toUpperCase();
    const stateChanging = method !== 'GET' && method !== 'HEAD';
    if (!stateChanging)
        return isSameOrigin(req);
    if (origin !== '')
        return isSameOrigin(req);
    const host = firstHeader(req.headers['host']);
    if (!isLoopbackHost(host))
        return false;
    return hostAdmit === undefined ? hasHostSession(req) : hostAdmit(req);
}
export function sendJson(res, status, body) {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify(body));
}
export function readLimit(url, fallback) {
    const raw = url.searchParams.get('limit');
    if (raw === null)
        return fallback;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed))
        return fallback;
    return Math.min(500, Math.max(1, parsed));
}
export async function readJsonBody(req, maxBytes = 64 * 1024) {
    const stream = req;
    const chunks = [];
    let total = 0;
    for await (const chunk of stream) {
        total += chunk.byteLength;
        if (total > maxBytes)
            throw new Error('body-too-large');
        chunks.push(chunk);
    }
    if (total === 0)
        return undefined;
    const text = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString('utf8');
    try {
        return JSON.parse(text);
    }
    catch {
        throw new Error('invalid-json');
    }
}
export async function readBinaryBody(req, maxBytes) {
    const stream = req;
    const chunks = [];
    let total = 0;
    for await (const chunk of stream) {
        total += chunk.byteLength;
        if (total > maxBytes) {
            for await (const rest of stream)
                void rest;
            return { ok: false, reason: 'body-too-large' };
        }
        chunks.push(chunk);
    }
    return { ok: true, bytes: new Uint8Array(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)))) };
}
export function headerOf(req, name) {
    const raw = req.headers[name.toLowerCase()];
    if (typeof raw === 'string')
        return raw;
    if (Array.isArray(raw) && typeof raw[0] === 'string')
        return raw[0];
    return undefined;
}
export function decodeHeaderText(raw) {
    if (raw === undefined || raw === '')
        return undefined;
    try {
        const text = Buffer.from(raw, 'base64').toString('utf8');
        return text === '' ? undefined : text;
    }
    catch {
        return undefined;
    }
}
