export const LEARN_AUTO_DEFAULTS = {
    enabled: false,
    intervalMinutes: 120,
    keywords: [],
    inventKeyword: true,
    searchEnabled: true,
    folderEnabled: false,
    localFolder: '',
};
export const LEARN_AUTO_MIN_MINUTES = 10;
export const LEARN_AUTO_MAX_MINUTES = 1440;
export const LEARN_AUTO_MAX_KEYWORDS = 8;
const MAX_KEYWORD_CHARS = 40;
const MAX_FOLDER_CHARS = 1024;
const clampMinutes = (value) => Math.min(LEARN_AUTO_MAX_MINUTES, Math.max(LEARN_AUTO_MIN_MINUTES, Math.round(value)));
function keywordList(value) {
    const raw = typeof value === 'string'
        ? value.split(/[,，、\n]/u)
        : Array.isArray(value) ? value : [];
    const seen = new Set();
    const out = [];
    for (const item of raw) {
        if (typeof item !== 'string')
            continue;
        const text = item.replace(/\s+/gu, ' ').trim().slice(0, MAX_KEYWORD_CHARS);
        if (text === '' || seen.has(text))
            continue;
        seen.add(text);
        out.push(text);
        if (out.length >= LEARN_AUTO_MAX_KEYWORDS)
            break;
    }
    return out;
}
export function resolveLearnAutoSettings(raw) {
    const record = typeof raw === 'object' && raw !== null ? raw : {};
    const interval = typeof record['intervalMinutes'] === 'number' && Number.isFinite(record['intervalMinutes'])
        ? record['intervalMinutes']
        : LEARN_AUTO_DEFAULTS.intervalMinutes;
    const folder = typeof record['localFolder'] === 'string'
        ? record['localFolder'].trim().slice(0, MAX_FOLDER_CHARS)
        : LEARN_AUTO_DEFAULTS.localFolder;
    return {
        enabled: typeof record['enabled'] === 'boolean' ? record['enabled'] : LEARN_AUTO_DEFAULTS.enabled,
        intervalMinutes: clampMinutes(interval),
        keywords: keywordList(record['keywords']),
        inventKeyword: typeof record['inventKeyword'] === 'boolean'
            ? record['inventKeyword']
            : LEARN_AUTO_DEFAULTS.inventKeyword,
        searchEnabled: typeof record['searchEnabled'] === 'boolean'
            ? record['searchEnabled']
            : LEARN_AUTO_DEFAULTS.searchEnabled,
        folderEnabled: typeof record['folderEnabled'] === 'boolean'
            ? record['folderEnabled']
            : LEARN_AUTO_DEFAULTS.folderEnabled,
        localFolder: folder,
    };
}
