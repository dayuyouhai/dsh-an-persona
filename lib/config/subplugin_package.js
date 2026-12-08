export const SUBPLUGIN_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;
const ENTRY_MAX = 200;
const TITLE_MAX = 40;
const VERSION_MAX = 40;
const DESCRIPTION_MAX = 200;
const CONFIG_MAX = 8 * 1024;
const CAPABILITY_MAX = 16;
const CAPABILITY_LEN = 40;
function asRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value
        : {};
}
function textOf(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const text = value.trim();
    return text === '' || text.length > max ? undefined : text;
}
function slugOf(name) {
    const base = name.split('/').pop() ?? 'subplugin';
    const slug = base
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24);
    return slug === '' ? 'subplugin' : slug;
}
export function relativeEntry(value) {
    const text = textOf(value, ENTRY_MAX);
    if (text === undefined)
        return undefined;
    if (text.includes('\0') || text.includes('\\'))
        return undefined;
    if (text.startsWith('/') || /^[a-zA-Z]:/.test(text))
        return undefined;
    const parts = text.replace(/^\.\//, '').split('/');
    if (parts.length === 0 || parts.some((part) => part === '' || part === '.' || part === '..'))
        return undefined;
    return parts.join('/');
}
function entryFromExports(value) {
    if (typeof value === 'string')
        return relativeEntry(value);
    const record = asRecord(value);
    const dot = record['.'];
    if (typeof dot === 'string')
        return relativeEntry(dot);
    const dotRecord = asRecord(dot);
    return relativeEntry(dotRecord['import']) ?? relativeEntry(dotRecord['default']);
}
function configOf(value) {
    if (value === undefined)
        return { ok: true };
    let text;
    try {
        text = JSON.stringify(value);
    }
    catch {
        return { ok: false };
    }
    if (text === undefined || Buffer.byteLength(text, 'utf8') > CONFIG_MAX)
        return { ok: false };
    return { ok: true, config: value };
}
function qrLoginOf(value) {
    const recordValue = asRecord(value);
    const kind = recordValue['kind'];
    if (kind !== 'wechat' && kind !== 'qq')
        return undefined;
    const label = textOf(recordValue['label'], TITLE_MAX) ?? (kind === 'wechat' ? '微信扫码登录' : 'QQ 扫码登录');
    return { kind, label };
}
export function parsePackageJson(raw, fallbackName) {
    const root = asRecord(raw);
    const name = textOf(root['name'], 80) ?? fallbackName;
    const persona = asRecord(root['dsh'] !== undefined ? asRecord(root['dsh'])['persona'] : undefined);
    const idText = textOf(persona['id'], 32);
    const id = idText !== undefined && SUBPLUGIN_ID_PATTERN.test(idText) ? idText : slugOf(name);
    const entry = relativeEntry(persona['entry'])
        ?? relativeEntry(root['main'])
        ?? relativeEntry(root['module'])
        ?? entryFromExports(root['exports'])
        ?? relativeEntry('index.js');
    if (entry === undefined)
        return { ok: false, code: 'bad-entry' };
    const config = configOf(persona['config']);
    if (!config.ok)
        return { ok: false, code: 'bad-config' };
    const capabilities = [];
    const capsRaw = persona['capabilities'];
    if (Array.isArray(capsRaw)) {
        for (const item of capsRaw.slice(0, CAPABILITY_MAX)) {
            const text = textOf(item, CAPABILITY_LEN);
            if (text !== undefined && !capabilities.includes(text))
                capabilities.push(text);
        }
    }
    const version = textOf(persona['version'], VERSION_MAX) ?? textOf(root['version'], VERSION_MAX);
    const description = textOf(persona['description'], DESCRIPTION_MAX) ?? textOf(root['description'], DESCRIPTION_MAX);
    const qrLogin = qrLoginOf(persona['qrLogin']);
    const manifest = {
        id,
        title: textOf(persona['title'], TITLE_MAX) ?? textOf(root['displayName'], TITLE_MAX) ?? name.slice(0, TITLE_MAX),
        entry,
        capabilities,
        ...(version === undefined ? {} : { version }),
        ...(description === undefined ? {} : { description }),
        ...(config.config === undefined ? {} : { config: config.config }),
        ...(qrLogin === undefined ? {} : { qrLogin }),
    };
    return { ok: true, manifest };
}
