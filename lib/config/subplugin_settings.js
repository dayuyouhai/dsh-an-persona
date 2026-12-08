import { SETTINGS_SECTIONS } from '../core/settings.js';
const MODULE_MAX = 300;
const TITLE_MAX = 40;
const CONFIG_MAX = 8192;
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;
const DIR_PATTERN = ID_PATTERN;
const VERSION_MAX = 40;
const DESCRIPTION_MAX = 200;
export const SUBPLUGIN_LIMIT = 16;
export const SUBPLUGIN_SECTION = 'subplugins';
export const SUBPLUGIN_MERGE_DEFAULT_SECONDS = 3;
export const SUBPLUGIN_MERGE_MAX_SECONDS = 10;
function asRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value
        : {};
}
function mergeSecondsOf(store) {
    const raw = asRecord(store.read(SUBPLUGIN_SECTION))['mergeSeconds'];
    if (typeof raw !== 'number' || !Number.isFinite(raw))
        return SUBPLUGIN_MERGE_DEFAULT_SECONDS;
    return Math.min(SUBPLUGIN_MERGE_MAX_SECONDS, Math.max(0, Math.round(raw)));
}
function textOf(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const text = value.trim();
    return text === '' || text.length > max ? undefined : text;
}
function moduleUsable(module) {
    return module.length <= MODULE_MAX &&
        !module.startsWith('./') && !module.startsWith('../') && !/[\r\n]/.test(module);
}
function jsonText(value) {
    try {
        const text = JSON.stringify(value);
        return text === undefined ? undefined : text;
    }
    catch {
        return undefined;
    }
}
function qrLoginOf(value) {
    const record = asRecord(value);
    const kind = record['kind'];
    if (kind !== 'wechat' && kind !== 'qq')
        return undefined;
    return {
        kind,
        label: textOf(record['label'], TITLE_MAX) ?? (kind === 'wechat' ? '微信扫码登录' : 'QQ 扫码登录'),
    };
}
function readEntries(store) {
    const root = asRecord(store.read(SUBPLUGIN_SECTION));
    const list = Array.isArray(root['entries']) ? root['entries'] : [];
    const out = [];
    for (const item of list) {
        const record = asRecord(item);
        const id = textOf(record['id'], 32);
        const module = textOf(record['module'], MODULE_MAX);
        if (id === undefined || module === undefined || !ID_PATTERN.test(id) || !moduleUsable(module))
            continue;
        if (out.some((entry) => entry.id === id))
            continue;
        let config;
        if (record['config'] !== undefined) {
            const text = jsonText(record['config']);
            if (text === undefined || Buffer.byteLength(text, 'utf8') > CONFIG_MAX)
                continue;
            config = JSON.parse(text);
        }
        const dir = textOf(record['dir'], 32);
        const version = textOf(record['version'], VERSION_MAX);
        const description = textOf(record['description'], DESCRIPTION_MAX);
        const qrLogin = qrLoginOf(record['qrLogin']);
        out.push({
            id,
            title: textOf(record['title'], TITLE_MAX) ?? id,
            module,
            enabled: record['enabled'] !== false,
            ...(config === undefined ? {} : { config }),
            ...(dir !== undefined && DIR_PATTERN.test(dir) ? { dir } : {}),
            ...(version === undefined ? {} : { version }),
            ...(description === undefined ? {} : { description }),
            ...(qrLogin === undefined ? {} : { qrLogin }),
            ...(record['source'] === 'upload' || record['source'] === 'builtin' || record['source'] === 'link' ? { source: record['source'] } : {}),
        });
        if (out.length >= SUBPLUGIN_LIMIT)
            break;
    }
    return out;
}
function saveEntries(store, entries) {
    const root = asRecord(store.read(SUBPLUGIN_SECTION));
    const result = store.save(SUBPLUGIN_SECTION, { ...root, entries });
    return result.ok ? { ok: true } : { ok: false, code: result.error ?? 'save-failed' };
}
function slugOf(module) {
    const base = module.split(/[\\/]/).pop() ?? 'plugin';
    const slug = base
        .replace(/\.(?:m?js|cjs)$/i, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24);
    return slug === '' ? 'subplugin' : slug;
}
function uniqueId(base, entries) {
    for (let index = 2; index <= SUBPLUGIN_LIMIT + 1; index += 1) {
        const candidate = `${base}-${index}`.slice(0, 32);
        if (!entries.some((entry) => entry.id === candidate))
            return candidate;
    }
    return `${base}-${Date.now() % 10000}`.slice(0, 32);
}
export function createSubpluginSettings(store) {
    const entries = () => readEntries(store);
    return {
        entries,
        mergeSeconds() {
            return mergeSecondsOf(store);
        },
        setMergeSeconds(value) {
            if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) ||
                value < 0 || value > SUBPLUGIN_MERGE_MAX_SECONDS) {
                return { ok: false, code: 'bad-seconds' };
            }
            const seconds = value;
            const root = asRecord(store.read(SUBPLUGIN_SECTION));
            const result = store.save(SUBPLUGIN_SECTION, { ...root, mergeSeconds: seconds });
            return result.ok
                ? { ok: true, seconds }
                : { ok: false, code: result.error ?? 'save-failed' };
        },
        add(input) {
            const record = asRecord(input);
            const module = textOf(record['module'], MODULE_MAX);
            if (module === undefined || !moduleUsable(module))
                return { ok: false, code: 'bad-module' };
            const list = entries();
            if (list.length >= SUBPLUGIN_LIMIT)
                return { ok: false, code: 'limit-reached' };
            const wanted = record['id'] === undefined ? '' : textOf(record['id'], 32) ?? '';
            if (record['id'] !== undefined && (wanted === '' || !ID_PATTERN.test(wanted))) {
                return { ok: false, code: 'bad-id' };
            }
            let id = wanted === '' ? slugOf(module) : wanted;
            if (list.some((entry) => entry.id === id)) {
                if (wanted !== '')
                    return { ok: false, code: 'duplicate-id' };
                id = uniqueId(id, list);
            }
            let config;
            if (record['config'] !== undefined) {
                const text = jsonText(record['config']);
                if (text === undefined)
                    return { ok: false, code: 'bad-config' };
                if (Buffer.byteLength(text, 'utf8') > CONFIG_MAX)
                    return { ok: false, code: 'config-too-large' };
                config = JSON.parse(text);
            }
            const entry = {
                id,
                title: textOf(record['title'], TITLE_MAX) ?? id,
                module,
                enabled: record['enabled'] !== false,
                ...(config === undefined ? {} : { config }),
            };
            const saved = saveEntries(store, [...list, entry]);
            return saved.ok ? { ok: true, entry } : saved;
        },
        put(entry) {
            if (!ID_PATTERN.test(entry.id) || !moduleUsable(entry.module))
                return { ok: false, code: 'bad-entry' };
            if (entry.config !== undefined) {
                const text = jsonText(entry.config);
                if (text === undefined)
                    return { ok: false, code: 'bad-config' };
                if (Buffer.byteLength(text, 'utf8') > CONFIG_MAX)
                    return { ok: false, code: 'config-too-large' };
            }
            const list = entries();
            const index = list.findIndex((item) => item.id === entry.id);
            if (index === -1 && list.length >= SUBPLUGIN_LIMIT)
                return { ok: false, code: 'limit-reached' };
            const next = index === -1
                ? [...list, entry]
                : [...list.slice(0, index), entry, ...list.slice(index + 1)];
            const saved = saveEntries(store, next);
            return saved.ok ? { ok: true, entry } : saved;
        },
        toggle(id, enabled) {
            const key = textOf(id, 32);
            if (key === undefined)
                return { ok: false, code: 'bad-id' };
            if (typeof enabled !== 'boolean')
                return { ok: false, code: 'bad-enabled' };
            const list = entries();
            const index = list.findIndex((entry) => entry.id === key);
            const current = list[index];
            if (current === undefined)
                return { ok: false, code: 'not-found' };
            const entry = { ...current, enabled };
            const next = [...list.slice(0, index), entry, ...list.slice(index + 1)];
            const saved = saveEntries(store, next);
            return saved.ok ? { ok: true, entry } : saved;
        },
        remove(id) {
            const key = textOf(id, 32);
            if (key === undefined)
                return { ok: false, code: 'bad-id' };
            const list = entries();
            const index = list.findIndex((entry) => entry.id === key);
            const entry = list[index];
            if (entry === undefined)
                return { ok: false, code: 'not-found' };
            const next = [...list.slice(0, index), ...list.slice(index + 1)];
            const saved = saveEntries(store, next);
            return saved.ok ? { ok: true, entry } : saved;
        },
    };
}
