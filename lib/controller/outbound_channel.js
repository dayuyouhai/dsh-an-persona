import { isDirectScope, platformOfScope } from '../core/scope.js';
export function routeOfScope(scope) {
    if (!isDirectScope(scope))
        return undefined;
    const platform = platformOfScope(scope);
    if (platform === undefined)
        return undefined;
    const id = scope.slice(scope.indexOf(':') + 3);
    if (id === '')
        return undefined;
    if (platform === 'qq') {
        return { scope, source: 'qq', action: 'qq.send', args: { target: `user:${id}` } };
    }
    if (platform === 'wx' || platform === 'wechat') {
        return { scope, source: 'wx', action: 'wechat.send', args: { target: `user:${id}` } };
    }
    return undefined;
}
export function createOutboundChannel(deps) {
    const target = () => {
        const scope = deps.lastScope();
        return scope === undefined ? undefined : routeOfScope(scope);
    };
    return {
        target,
        async deliver(text) {
            const content = typeof text === 'string' ? text.trim() : '';
            if (content === '')
                return { ok: false, line: 'empty-text' };
            const route = target();
            if (route === undefined)
                return { ok: false, line: 'no-platform-target' };
            try {
                const result = await deps.runAction(route.action, { ...route.args, text: content }, {
                    scope: route.scope,
                    now: (deps.now ?? Date.now)(),
                });
                return result.ok ? { ok: true, source: route.source } : { ok: false, line: result.line };
            }
            catch (error) {
                return { ok: false, line: error instanceof Error ? error.message : String(error) };
            }
        },
    };
}
