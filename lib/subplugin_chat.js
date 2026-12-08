import { normalizeScope, OWNER_SCOPE, platformOfScope } from './core/scope.js';
import { writeBehavior } from './memory/debug_log.js';
function toMessage(entry, scope) {
    return {
        id: entry.id,
        at: entry.at,
        role: entry.role,
        text: entry.text,
        scope,
        ...(entry.src === 'wake' ? { src: 'wake' } : {}),
        ...(entry.source === undefined ? {} : { source: entry.source }),
    };
}
export function createSubpluginChat(deps) {
    const logOf = (scope) => (scope === OWNER_SCOPE ? deps.ownerLog : deps.chatOf(scope));
    const scopeOf = (raw) => {
        if (raw === undefined || raw === '')
            return OWNER_SCOPE;
        const result = normalizeScope(raw);
        if (!result.ok) {
            deps.note(`subplugin:chat-scope:${result.reason}`);
            return undefined;
        }
        return result.scope;
    };
    return {
        history(rawScope, options = {}) {
            const scope = scopeOf(rawScope);
            if (scope === undefined)
                return { messages: [], hasMore: false };
            const limit = Math.max(1, Math.min(100, Math.round(options.limit ?? 20)));
            const page = logOf(scope).page({ limit, ...(options.before === undefined ? {} : { before: options.before }) });
            return { messages: page.messages.map((entry) => toMessage(entry, scope)), hasMore: page.hasMore };
        },
        send(rawScope, text, options = {}) {
            const scope = scopeOf(rawScope);
            if (scope === undefined) {
                writeBehavior(deps.debug, 'subplugin', { name: 'chat.send', ok: false, detail: 'scope-invalid' });
                return undefined;
            }
            const source = options.source ?? platformOfScope(scope);
            const entry = logOf(scope).append('persona', String(text ?? ''), options.why, undefined, options.src, source);
            writeBehavior(deps.debug, 'subplugin', {
                name: 'chat.send',
                ok: entry !== undefined,
                ...(entry === undefined ? { detail: 'chat-log-rejected' } : { detail: `scope=${scope}` }),
            });
            return entry === undefined ? undefined : toMessage(entry, scope);
        },
        onMessage(listener) {
            return deps.hub.subscribe((message) => { listener(message); });
        },
    };
}
