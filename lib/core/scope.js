export const OWNER_SCOPE = 'u-1';
export const OWNER_PERSON = 'person:owner';
export const PERSON_PLATFORMS = ['qq', 'wx', 'wecom', 'tg', 'dock'];
export const PUBLIC_PLATFORMS = ['tieba', 'forum', 'scene'];
const PLATFORMS = [...PERSON_PLATFORMS, ...PUBLIC_PLATFORMS];
export function audienceOf(scope) {
    const kind = scopeKind(scope);
    return kind === 'owner' ? 'owner' : kind === 'person' ? 'guest' : 'public';
}
const MAX_ID_LEN = 128;
export function scopeKind(scope) {
    if (scope === OWNER_SCOPE)
        return 'owner';
    const platform = platformOfScope(scope);
    if (platform !== undefined && PERSON_PLATFORMS.includes(platform))
        return 'person';
    return 'public';
}
export function normalizeScope(raw) {
    if (typeof raw !== 'string')
        return { ok: false, reason: 'not-a-string' };
    const value = raw.trim();
    if (value === '')
        return { ok: false, reason: 'empty' };
    if (value === OWNER_SCOPE)
        return { ok: true, scope: value };
    const index = value.indexOf(':');
    if (index <= 0 || index === value.length - 1)
        return { ok: false, reason: 'missing-id' };
    const platform = value.slice(0, index);
    const id = value.slice(index + 1);
    if (!PLATFORMS.includes(platform))
        return { ok: false, reason: `unknown-platform:${platform}` };
    if (id.includes(':'))
        return { ok: false, reason: 'nested-colon' };
    if (/\s/.test(id))
        return { ok: false, reason: 'whitespace-in-id' };
    if (id.length > MAX_ID_LEN)
        return { ok: false, reason: 'id-too-long' };
    return { ok: true, scope: value };
}
export function isDirectScope(scope) {
    const index = scope.indexOf(':');
    if (index <= 0)
        return false;
    const rest = scope.slice(index + 1);
    return rest.startsWith('u.') && rest.length > 2;
}
export function resolveScopeByPerson(platformWho, personOf) {
    if (!isDirectScope(platformWho))
        return platformWho;
    if (scopeKind(platformWho) !== 'person')
        return platformWho;
    return personOf(platformWho) === OWNER_PERSON ? OWNER_SCOPE : platformWho;
}
export function platformOfScope(scope) {
    const index = scope.indexOf(':');
    return index <= 0 ? undefined : scope.slice(0, index).toLowerCase();
}
const PLATFORM_LABELS = {
    wx: '微信',
    wechat: '微信',
    qq: 'QQ',
    wecom: '企业微信',
    tg: 'Telegram',
    telegram: 'Telegram',
    dock: 'Dock',
    tieba: '贴吧',
    forum: '论坛',
    scene: '场景',
};
export function platformLabelOf(platform) {
    if (platform === undefined || platform === '')
        return '';
    const key = platform.toLowerCase();
    return PLATFORM_LABELS[key] ?? key;
}
export function scopeOf(value) {
    return typeof value === 'string' && value !== '' ? value : OWNER_SCOPE;
}
