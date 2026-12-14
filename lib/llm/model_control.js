import { createModelSettingsStore, resolveBrainModelTarget, resolveOfficialSearchEnabled, resolveSearchModelTarget } from '../config/model_settings.js';
import { applyOfficialWebSearch } from '../core/web_search_provider.js';
const text = (value) => typeof value === 'string' ? value.trim().slice(0, 200) : '';
const errorMessage = (error) => error instanceof Error ? error.message : String(error);
const BASE_URL_KEYS = ['baseUrl', 'base_url', 'baseURL', 'apiBase', 'endpoint', 'url'];
const KEY_REF_KEYS = ['apiKeyEnv', 'api_key_env', 'apiKeyName'];
function parseProviders(value) {
    if (!Array.isArray(value))
        return undefined;
    const out = [];
    for (const raw of value) {
        const row = typeof raw === 'object' && raw !== null ? raw : {};
        const id = text(row['id']);
        if (id === '')
            continue;
        const provider = { id, name: text(row['name']) || id };
        for (const key of BASE_URL_KEYS) {
            const base = text(row[key]);
            if (base !== '') {
                provider.baseUrl = base;
                break;
            }
        }
        for (const key of KEY_REF_KEYS) {
            const ref = text(row[key]);
            if (ref !== '') {
                provider.apiKeyEnv = ref;
                break;
            }
        }
        out.push(provider);
    }
    return out;
}
function parseModels(value) {
    if (!Array.isArray(value))
        return undefined;
    const out = [];
    for (const raw of value) {
        const row = typeof raw === 'object' && raw !== null ? raw : {};
        const id = text(row['id']);
        if (id === '')
            continue;
        const model = { id, name: text(row['name']) || id };
        const description = text(row['description']);
        if (description !== '')
            model.description = description;
        const modalities = Array.isArray(row['inputModalities'])
            ? row['inputModalities'].filter((item) => typeof item === 'string').map((item) => text(item)).filter((item) => item !== '')
            : [];
        if (modalities.length > 0)
            model.inputModalities = modalities;
        out.push(model);
    }
    return out;
}
function parseReasoning(value) {
    const root = typeof value === 'object' && value !== null ? value : {};
    const reasoning = typeof root['reasoning'] === 'object' && root['reasoning'] !== null
        ? root['reasoning']
        : undefined;
    if (reasoning === undefined)
        return undefined;
    const efforts = [];
    const raw = Array.isArray(reasoning['efforts']) ? reasoning['efforts'] : [];
    for (const item of raw) {
        const row = typeof item === 'object' && item !== null ? item : {};
        const id = text(row['id']);
        if (id === '')
            continue;
        const effort = { id, name: text(row['name']) || id };
        const description = text(row['description']);
        if (description !== '')
            effort.description = description;
        efforts.push(effort);
    }
    if (efforts.length === 0)
        return undefined;
    const out = { efforts };
    const defaultEffort = text(reasoning['defaultEffort']);
    if (defaultEffort !== '')
        out.defaultEffort = defaultEffort;
    return out;
}
function readCurrent(service) {
    let selected;
    try {
        selected = service?.currentSelection?.();
    }
    catch {
        return undefined;
    }
    const row = typeof selected === 'object' && selected !== null ? selected : {};
    const provider = text(row['provider']);
    const model = text(row['model']);
    if (provider === '' || model === '')
        return undefined;
    const effort = text(row['reasoningEffort']);
    return effort === '' ? { provider, model } : { provider, model, reasoningEffort: effort };
}
async function listModels(llm, providerId) {
    let timer;
    try {
        return await Promise.race([
            Promise.resolve().then(() => llm.listModels?.(providerId)),
            new Promise((_resolve, reject) => {
                timer = setTimeout(() => reject(new Error('模型目录查询超时')), 3_000);
            }),
        ]);
    }
    finally {
        if (timer !== undefined)
            clearTimeout(timer);
    }
}
function createModelCatalog(ctx, modelSettings) {
    const llm = ctx.get('llm');
    const modelService = ctx.get('agentDefaultModel');
    return async () => {
        const snapshot = { groups: [], failures: [] };
        const current = readCurrent(modelService);
        if (current !== undefined)
            snapshot.current = current;
        const fail = (id, name, message) => {
            snapshot.failures?.push({ id, name, message });
        };
        const locked = modelSettings.current().locked;
        const target = locked ?? (current === undefined ? undefined : { provider: current.provider, model: current.model });
        if (target !== undefined && typeof llm?.resolveModelInfo === 'function') {
            try {
                const parsed = parseReasoning(await llm.resolveModelInfo(target.provider, target.model));
                if (parsed !== undefined)
                    snapshot.reasoning = parsed;
            }
            catch {
            }
        }
        if (typeof llm?.listProviders !== 'function' || typeof llm.listModels !== 'function') {
            fail('dsh', 'DSH', '宿主没有提供模型目录服务');
            return snapshot;
        }
        let providers;
        try {
            providers = parseProviders(llm.listProviders());
        }
        catch (error) {
            fail('dsh', 'DSH', errorMessage(error));
            return snapshot;
        }
        if (providers === undefined) {
            fail('dsh', 'DSH', '模型目录返回了意外结构');
            return snapshot;
        }
        const entries = await Promise.all(providers.map(async (provider) => {
            try {
                const models = parseModels(await listModels(llm, provider.id));
                if (models === undefined) {
                    return { kind: 'failure', value: { ...provider, message: '模型目录返回了意外结构' } };
                }
                return { kind: 'group', value: { ...provider, models } };
            }
            catch (error) {
                return { kind: 'failure', value: { ...provider, message: errorMessage(error) } };
            }
        }));
        for (const entry of entries) {
            if (entry.kind === 'group') {
                if (entry.value.models.length > 0)
                    snapshot.groups.push(entry.value);
            }
            else {
                snapshot.failures?.push(entry.value);
            }
        }
        return snapshot;
    };
}
export function createModelControl(ctx, settings) {
    const llm = ctx.get('llm');
    const modelSettings = createModelSettingsStore({
        settings,
        onSave: (next) => {
            applyOfficialWebSearch(ctx.get('web'), resolveOfficialSearchEnabled(next));
        },
    });
    applyOfficialWebSearch(ctx.get('web'), resolveOfficialSearchEnabled(modelSettings.current()));
    const modelCatalog = createModelCatalog(ctx, modelSettings);
    const resolveModelOverride = () => modelSettings.current().locked ?? undefined;
    const resolveSearchModel = () => resolveSearchModelTarget(modelSettings.current());
    const resolveSearchModelMode = () => modelSettings.current().searchModel?.mode === 'custom' ? 'custom' : 'follow';
    const resolveOfficialSearch = () => resolveOfficialSearchEnabled(modelSettings.current());
    const resolveBrainModel = () => resolveBrainModelTarget(modelSettings.current());
    const resolveSearchTarget = () => {
        const explicit = resolveSearchModel();
        if (explicit !== undefined)
            return explicit;
        const locked = modelSettings.current().locked;
        if (locked !== null)
            return locked;
        const current = readCurrent(ctx.get('agentDefaultModel'));
        return current === undefined ? undefined : { provider: current.provider, model: current.model };
    };
    const resolveReasoningEffort = async (target) => {
        const effort = modelSettings.current().reasoningEffort;
        if (effort === '')
            return undefined;
        if (typeof llm?.resolveModelInfo !== 'function')
            return undefined;
        try {
            const info = parseReasoning(await llm.resolveModelInfo(target.provider, target.model));
            return info?.efforts.some((one) => one.id === effort) === true ? effort : undefined;
        }
        catch {
            return undefined;
        }
    };
    const resolveLocalModel = (selection) => {
        const provider = (selection.provider ?? '').trim();
        const model = (selection.model ?? '').trim();
        if (provider === '' || model === '')
            return undefined;
        const marked = (modelSettings.current().localModels ?? []).some((one) => one.provider === provider && one.model === model);
        return marked ? true : undefined;
    };
    const resolveLocalIdleTimeoutMs = () => {
        const seconds = modelSettings.current().localIdleTimeoutSeconds;
        return seconds === undefined ? undefined : seconds * 1_000;
    };
    return {
        modelSettings,
        modelCatalog,
        searchModel: resolveSearchModel,
        searchModelMode: resolveSearchModelMode,
        officialSearchEnabled: resolveOfficialSearch,
        searchTarget: resolveSearchTarget,
        panel: { modelSettings, modelCatalog },
        reasoner: { resolveModelOverride, resolveBrainModelOverride: resolveBrainModel, resolveSearchModelMode, resolveReasoningEffort, capabilityVersion: () => modelSettings.version?.() ?? 0, resolveLocalModel, resolveLocalIdleTimeoutMs },
    };
}
