export const OWNED_KINDS = new Set([
    'chat',
    'event',
    'mind',
    'subjective',
    'file',
    'reasoning',
    'learn',
    'weather',
    'live_session',
    'subplugin_account',
]);
export function isOwnedKind(kind) {
    return OWNED_KINDS.has(kind);
}
export const SESSION_PROJECTION_KIND = 'session_projection';
export const NO_FTS_RECORD_KINDS = new Set([SESSION_PROJECTION_KIND]);
