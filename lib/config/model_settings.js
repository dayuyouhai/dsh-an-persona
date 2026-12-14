export const MAX_REASONING_EFFORT_LENGTH = 40;
export const LOCAL_IDLE_TIMEOUT_SECONDS = { min: 30, max: 1800, def: 90 };
export const MODEL_DEFAULTS = {
    locked: null,
    reasoningEffort: '',
    factCheck: { mode: 'off', threshold: 0.9 },
};
const MAX_LOCAL_MODELS = 20;
const MAX_SEARCH_SOURCES = 8;
const MAX_SEARCH_SOURCE_URL = 300;
const MAX_SEARCH_SOURCE_KEY = 400;
function parseSearchSource(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        return undefined;
    const row = value;
    const provider = typeof row['provider'] === 'string' ? row['provider'].trim().slice(0, 120) : '';
    const url = typeof row['url'] === 'string' ? row['url'].trim().slice(0, MAX_SEARCH_SOURCE_URL) : '';
    const key = typeof row['key'] === 'string' ? row['key'].trim().slice(0, MAX_SEARCH_SOURCE_KEY) : '';
    if (provider === '' || url === '')
        return undefined;
    try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
            return undefined;
    }
    catch {
        return undefined;
    }
    return { provider, url, key };
}
export function resolveModelSettings(raw) {
    const record = typeof raw === 'object' && raw !== null ? raw : {};
    const str = (value) => typeof value === 'string' ? value.slice(0, 200).trim() : '';
    const lock = (value) => {
        const row = typeof value === 'object' && value !== null ? value : {};
        const provider = str(row['provider']);
        const modelName = str(row['model']);
        return provider !== '' && modelName !== '' ? { provider, model: modelName } : null;
    };
    const capabilityModel = (value) => {
        if (typeof value !== 'object' || value === null || Array.isArray(value))
            return undefined;
        const row = value;
        const provider = str(row['provider']);
        const modelName = str(row['model']);
        const mode = row['mode'] === 'custom' ? 'custom' : 'follow';
        return { mode, provider, model: modelName };
    };
    const searchModelSetting = (value) => {
        if (typeof value !== 'object' || value === null || Array.isArray(value))
            return undefined;
        const row = value;
        const provider = str(row['provider']);
        const modelName = str(row['model']);
        const mode = row['mode'] === 'custom' ? 'custom' : 'follow';
        return { mode, provider, model: modelName, official: row['official'] === true };
    };
    const lockedValue = lock(record['locked']);
    const searchModel = searchModelSetting(record['searchModel']);
    const brainModel = capabilityModel(record['brainModel']);
    const factCheck = (() => {
        const row = typeof record['factCheck'] === 'object' && record['factCheck'] !== null
            ? record['factCheck']
            : {};
        const mode = row['mode'] === 'local' ? 'local' : 'off';
        const raw = typeof row['threshold'] === 'number' ? row['threshold'] : Number.NaN;
        const threshold = Number.isFinite(raw) ? Math.min(0.99, Math.max(0.5, raw)) : MODEL_DEFAULTS.factCheck.threshold;
        return { mode, threshold };
    })();
    const effort = str(record['reasoningEffort']).slice(0, MAX_REASONING_EFFORT_LENGTH);
    const reasoningEffort = effort;
    const localModels = [];
    const localRaw = Array.isArray(record['localModels']) ? record['localModels'] : [];
    for (const item of localRaw) {
        const one = lock(item);
        if (one === null)
            continue;
        if (localModels.some((known) => known.provider === one.provider && known.model === one.model))
            continue;
        localModels.push(one);
        if (localModels.length >= MAX_LOCAL_MODELS)
            break;
    }
    const out = { locked: lockedValue, reasoningEffort, factCheck };
    const searchSources = [];
    const rawSources = Array.isArray(record['searchSources']) ? record['searchSources'] : [];
    for (const item of rawSources) {
        const one = parseSearchSource(item);
        if (one === undefined)
            continue;
        if (searchSources.some((known) => known.provider === one.provider))
            continue;
        searchSources.push(one);
        if (searchSources.length >= MAX_SEARCH_SOURCES)
            break;
    }
    if (searchSources.length > 0)
        out.searchSources = searchSources;
    const localIdleRaw = typeof record['localIdleTimeoutSeconds'] === 'number' ? record['localIdleTimeoutSeconds'] : Number.NaN;
    if (Number.isFinite(localIdleRaw)) {
        out.localIdleTimeoutSeconds = Math.min(LOCAL_IDLE_TIMEOUT_SECONDS.max, Math.max(LOCAL_IDLE_TIMEOUT_SECONDS.min, Math.round(localIdleRaw)));
    }
    if (localModels.length > 0)
        out.localModels = localModels;
    if (searchModel !== undefined)
        out.searchModel = searchModel;
    if (brainModel !== undefined)
        out.brainModel = brainModel;
    return out;
}
export function resolveSearchModelTarget(settings) {
    const chosen = settings.searchModel;
    if (chosen?.mode !== 'custom')
        return undefined;
    return chosen.provider !== '' && chosen.model !== ''
        ? { provider: chosen.provider, model: chosen.model }
        : undefined;
}
export function resolveOfficialSearchEnabled(settings) {
    return settings.searchModel?.official === true;
}
export function resolveSearchSource(settings, provider) {
    const id = provider.trim();
    if (id === '')
        return undefined;
    return (settings.searchSources ?? []).find((one) => one.provider === id);
}
export function resolveBrainModelTarget(settings) {
    const chosen = settings.brainModel;
    if (chosen?.mode !== 'custom')
        return undefined;
    return chosen.provider !== '' && chosen.model !== ''
        ? { provider: chosen.provider, model: chosen.model }
        : undefined;
}
export function createModelSettingsStore(options) {
    const fallback = options.fallback ?? MODEL_DEFAULTS;
    let current = resolveModelSettings(options.settings.read('model') ?? fallback);
    let version = 0;
    return {
        current: () => current,
        version: () => version,
        save(patch) {
            const raw = typeof patch === 'object' && patch !== null && !Array.isArray(patch)
                ? patch
                : {};
            const merged = { ...current, ...raw };
            if (typeof raw['searchModel'] === 'object' && raw['searchModel'] !== null && !Array.isArray(raw['searchModel'])) {
                merged['searchModel'] = {
                    ...(typeof current.searchModel === 'object' ? current.searchModel : {}),
                    ...raw['searchModel'],
                };
            }
            if (typeof raw['brainModel'] === 'object' && raw['brainModel'] !== null && !Array.isArray(raw['brainModel'])) {
                merged['brainModel'] = {
                    ...(typeof current.brainModel === 'object' ? current.brainModel : {}),
                    ...raw['brainModel'],
                };
            }
            if (typeof raw['factCheck'] === 'object' && raw['factCheck'] !== null && !Array.isArray(raw['factCheck'])) {
                merged['factCheck'] = {
                    ...current.factCheck,
                    ...raw['factCheck'],
                };
            }
            const next = resolveModelSettings(merged);
            if (JSON.stringify(next) === JSON.stringify(current)) {
                return { ok: false, error: 'no-valid-field' };
            }
            const written = options.settings.save('model', next);
            if (written.ok) {
                current = next;
                version += 1;
                try {
                    options.onSave?.(next);
                }
                catch {
                }
            }
            return written.ok ? { ok: true, settings: next } : { ok: false, error: written.error };
        },
    };
}
