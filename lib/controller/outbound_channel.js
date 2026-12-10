import { isDirectScope, platformOfScope, OWNER_SCOPE } from '../core/scope.js';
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
function pick(deps) {
    const mark = deps.lastMark();
    const latest = deps.platformMarks?.()[0];
    const known = mark !== undefined && mark.at !== '';
    const fresher = latest !== undefined && (!known || latest.at > mark.at) ? latest : undefined;
    if (mark !== undefined && mark.scope === OWNER_SCOPE) {
        const route = fresher === undefined ? undefined : routeOfScope(fresher.scope);
        return route === undefined ? undefined : { route, fallback: true };
    }
    if (fresher !== undefined) {
        const route = routeOfScope(fresher.scope);
        if (route !== undefined)
            return { route, fallback: true };
    }
    if (mark !== undefined) {
        const direct = routeOfScope(mark.scope);
        if (direct !== undefined)
            return { route: direct, fallback: false };
    }
    const route = latest === undefined ? undefined : routeOfScope(latest.scope);
    return route === undefined ? undefined : { route, fallback: true };
}
export function createOutboundChannel(deps) {
    const clock = () => (deps.now ?? Date.now)();
    const describe = (mark) => (mark === undefined ? '无' : mark.scope);
    const log = (ok, reason, detail) => {
        deps.debug?.write({
            at: new Date(clock()).toISOString(),
            kind: 'wake',
            trigger: 'deliver',
            name: reason,
            ok,
            detail,
        });
    };
    const target = () => pick(deps)?.route;
    const panelReason = (head, detail) => {
        const tail = typeof detail === 'string' ? detail.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
        return tail === '' ? head : `${head}：${tail}`;
    };
    return {
        target,
        async deliver(text) {
            const content = typeof text === 'string' ? text.trim() : '';
            if (content === '')
                return { ok: false, line: 'empty-text', unsent: '内容为空' };
            const picked = pick(deps);
            if (picked === undefined) {
                if (deps.platformMarks?.().some((mark) => routeOfScope(mark.scope) !== undefined) === true) {
                    return { ok: false, line: 'no-platform-target', panelOnly: true };
                }
                log(false, 'no-platform-target', `last-channel=${describe(deps.lastMark())}；最近平台线=${describe(deps.platformMarks?.()[0])}`);
                return { ok: false, line: 'no-platform-target', unsent: panelReason('没有可投递的平台线') };
            }
            try {
                const result = await deps.runAction(picked.route.action, { ...picked.route.args, text: content }, {
                    scope: picked.route.scope,
                    now: clock(),
                });
                if (result.ok) {
                    if (picked.fallback)
                        log(true, 'fallback', `发给 ${picked.route.scope}；last-channel=${describe(deps.lastMark())}`);
                    return { ok: true, source: picked.route.source };
                }
                log(false, 'send-failed', `${result.line ?? ''}；目标=${picked.route.scope}`);
                return { ok: false, line: result.line, unsent: panelReason('平台发送失败', result.line) };
            }
            catch (error) {
                const line = error instanceof Error ? error.message : String(error);
                log(false, 'send-failed', `${line}；目标=${picked.route.scope}`);
                return { ok: false, line, unsent: panelReason('平台发送失败', line) };
            }
        },
    };
}
