import { randomBytes } from 'node:crypto';
import { qrSvg } from './qr_svg.js';
const SESSION_TTL_MS = 10 * 60 * 1000;
const SESSION_LIMIT = 8;
function usableUrl(value) {
    if (typeof value !== 'string')
        throw new Error('qr-url-missing');
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:')
        throw new Error('qr-url-scheme');
    return url.href;
}
export function createQrLogin(options) {
    const fetchImpl = options.fetchImpl ?? globalThis.fetch;
    const now = options.now ?? Date.now;
    const randomId = options.randomId ?? (() => randomBytes(12).toString('hex'));
    const sessions = new Map();
    const prune = () => {
        for (const [id, session] of sessions) {
            if (now() - session.createdAt > SESSION_TTL_MS)
                sessions.delete(id);
        }
        while (sessions.size >= SESSION_LIMIT) {
            const oldest = sessions.keys().next().value;
            if (oldest === undefined)
                break;
            sessions.delete(oldest);
        }
    };
    const start = async (id) => {
        const pluginId = typeof id === 'string' ? id : '';
        if (pluginId === '')
            return { ok: false, code: 'qr-unsupported' };
        if (typeof fetchImpl !== 'function')
            return { ok: false, code: 'fetch-unavailable' };
        let adapter;
        try {
            adapter = await options.loadAdapter(pluginId);
        }
        catch {
            return { ok: false, code: 'qr-upstream' };
        }
        if (adapter === undefined)
            return { ok: false, code: 'qr-unsupported' };
        prune();
        const config = options.getConfig(pluginId) ?? {};
        try {
            const result = await adapter.start({ config, fetchImpl });
            const sessionId = randomId();
            const url = usableUrl(result.url);
            sessions.set(sessionId, {
                id: sessionId,
                pluginId,
                kind: adapter.kind,
                createdAt: now(),
                state: result.state,
            });
            return {
                ok: true,
                session: sessionId,
                kind: adapter.kind,
                url,
                svg: qrSvg(url),
                expiresInMs: SESSION_TTL_MS,
            };
        }
        catch {
            return { ok: false, code: 'qr-upstream' };
        }
    };
    const poll = async (id, session) => {
        const pluginId = typeof id === 'string' ? id : '';
        const sessionId = typeof session === 'string' ? session : '';
        const item = sessions.get(sessionId);
        if (item === undefined || item.pluginId !== pluginId)
            return { ok: false, code: 'qr-session-missing' };
        if (now() - item.createdAt > SESSION_TTL_MS) {
            sessions.delete(sessionId);
            return { ok: true, status: 'expired' };
        }
        let adapter;
        try {
            adapter = await options.loadAdapter(pluginId);
        }
        catch {
            return { ok: false, code: 'qr-upstream' };
        }
        if (adapter === undefined) {
            sessions.delete(sessionId);
            return { ok: false, code: 'qr-unsupported' };
        }
        const config = options.getConfig(pluginId) ?? {};
        try {
            const result = await adapter.poll({ config, state: item.state, fetchImpl });
            if (result.ok && (result.status === 'confirmed' || result.status === 'expired'))
                sessions.delete(sessionId);
            return result;
        }
        catch {
            return { ok: false, code: 'qr-upstream' };
        }
    };
    return {
        start,
        poll,
        cancel: (session) => {
            if (typeof session === 'string')
                sessions.delete(session);
        },
    };
}
