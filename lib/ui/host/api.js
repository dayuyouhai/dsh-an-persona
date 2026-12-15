import { API_PREFIX, isAdmitted, sendJson } from './http.js';
import { createHttpRoutes } from './routes/table.js';
import { writeBehavior } from '../../memory/debug_log.js';
import { createRouteRegistry } from '../../kernel/routes/registry.js';
export { runDoctor } from './doctor.js';
const ATLAS_DISPOSERS = new WeakMap();
function withScopedConnection(ctx, connection) {
    let scoped = connection;
    try {
        ctx.inject(['connection', 'connection.authentication'], (inner) => {
            const next = inner.get('connection');
            if (typeof next === 'object' && next !== null)
                scoped = next;
        });
    }
    catch {
    }
    return () => scoped;
}
export function hostAdmitFrom(ctx) {
    const candidate = ctx.get('connection');
    if (typeof candidate !== 'object' || candidate === null)
        return undefined;
    const base = candidate;
    if (typeof base.admit !== 'function' && typeof base.requestRejection !== 'function')
        return undefined;
    const current = withScopedConnection(ctx, base);
    return (req) => {
        const connection = current();
        const admit = connection.admit;
        try {
            if (typeof admit === 'function') {
                const admission = admit.call(connection, req);
                return typeof admission === 'object' && admission !== null && 'peer' in admission;
            }
            const rejection = connection.requestRejection;
            return typeof rejection === 'function' && rejection.call(connection, req) === undefined;
        }
        catch {
            return false;
        }
    };
}
export function registerPersonaApi(ctx, deps) {
    let server;
    const candidate = ctx.get('webServer');
    if (typeof candidate === 'object' && candidate !== null) {
        const maybe = candidate;
        if (typeof maybe.register === 'function')
            server = maybe;
    }
    if (server === undefined) {
        return { registered: false, reason: 'webServer-unavailable', dispose: () => { } };
    }
    const hostAdmit = deps.hostAdmit ?? hostAdmitFrom(ctx);
    const effectiveDeps = hostAdmit === undefined ? deps : { ...deps, hostAdmit };
    const routes = deps.routes ?? createRouteRegistry({
        enabled: (owner) => owner === 'kernel' || (deps.moduleEnabled?.(owner) ?? true),
    });
    let atlasDispose = ATLAS_DISPOSERS.get(routes);
    if (atlasDispose === undefined) {
        atlasDispose = createHttpRoutes(effectiveDeps, routes).dispose;
        ATLAS_DISPOSERS.set(routes, atlasDispose);
    }
    const dispatch = async (req, res) => {
        if (!isAdmitted(req, effectiveDeps.hostAdmit)) {
            sendJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'cross-origin' } });
            return;
        }
        const method = (req.method ?? 'GET').toUpperCase();
        if (method !== 'GET' && method !== 'POST') {
            sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: method } });
            return;
        }
        const url = new URL(req.url ?? '/', 'http://persona.local');
        const route = routes.match(method, url.pathname);
        if (route === undefined) {
            sendJson(res, 404, { ok: false, error: { code: 'not-found', message: url.pathname } });
            return;
        }
        const handled = await route.handler(req, res, { method, path: url.pathname, url });
        if (!handled) {
            sendJson(res, 404, { ok: false, error: { code: 'not-found', message: url.pathname } });
        }
    };
    const lastReadAt = new Map();
    const shouldRecordRoute = (method, path) => {
        if (path.startsWith(`${API_PREFIX}/atlas`) && path !== `${API_PREFIX}/atlas/data`)
            return false;
        const debugRead = path.startsWith(`${API_PREFIX}/trace`) || path.startsWith(`${API_PREFIX}/debug`) || path.startsWith(`${API_PREFIX}/doctor`);
        if (method === 'GET' && debugRead)
            return false;
        if (method !== 'GET')
            return true;
        const now = Date.now();
        const last = lastReadAt.get(path);
        if (last !== undefined && now - last < 30_000)
            return false;
        lastReadAt.set(path, now);
        return true;
    };
    const recordRoute = (req, res, started, error) => {
        const method = (req.method ?? 'GET').toUpperCase();
        const path = new URL(req.url ?? '/', 'http://persona.local').pathname;
        if (!shouldRecordRoute(method, path))
            return;
        const status = error === undefined ? (res.statusCode || 200) : (res.statusCode || 500);
        writeBehavior(typeof deps.debug?.write === 'function' ? deps.debug : undefined, 'api', {
            name: `${method} ${path}`,
            ok: error === undefined && status < 400,
            status,
            ms: Date.now() - started,
            ...(error === undefined ? {} : { detail: error instanceof Error ? error.message : String(error) }),
        });
    };
    const handler = async (req, res) => {
        const started = Date.now();
        try {
            await dispatch(req, res);
        }
        catch (error) {
            recordRoute(req, res, started, error);
            throw error;
        }
        recordRoute(req, res, started);
    };
    let disposeRoute;
    try {
        disposeRoute = server.register({
            kind: 'prefix',
            path: API_PREFIX,
            auth: 'anonymous',
            handler,
        });
    }
    catch (error) {
        return {
            registered: false,
            reason: `register-failed: ${error instanceof Error ? error.message : String(error)}`,
            dispose: () => { },
        };
    }
    let disposed = false;
    const dispose = () => {
        if (disposed)
            return;
        disposed = true;
        atlasDispose();
        disposeRoute?.();
    };
    ctx.effect?.(() => dispose, `${API_PREFIX} route`);
    return { registered: true, dispose };
}
