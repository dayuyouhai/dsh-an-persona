const text = (value) => typeof value === 'string' ? value.trim().slice(0, 200) : '';
const errorMessage = (error) => error instanceof Error ? error.message : String(error);
const hasNativeSearch = (info) => {
    if (typeof info?.webSearch === 'boolean')
        return info.webSearch;
    if (typeof info?.supportsWebSearch === 'boolean')
        return info.supportsWebSearch;
    return undefined;
};
export function createModelCapabilityProbe(llm, resolveModel, settingsVersion) {
    const service = llm;
    const cache = new Map();
    let cachedVersion = settingsVersion?.() ?? 0;
    const probe = async (provider, model) => {
        const checkedAt = new Date().toISOString();
        const errors = {};
        let info;
        if (typeof service?.resolveModelInfo !== 'function') {
            errors.image = '宿主没有暴露模型信息查询';
        }
        else {
            try {
                info = await service.resolveModelInfo(provider, model);
            }
            catch (error) {
                errors.image = `模型信息查询失败：${errorMessage(error)}`;
            }
            if (info === undefined && errors.image === undefined) {
                errors.image = '宿主没有返回该模型的元数据';
            }
        }
        const modalities = info?.inputModalities;
        const hasModalities = Array.isArray(modalities);
        const nativeFile = hasModalities && modalities.includes('file');
        const canText = hasModalities && modalities.includes('text');
        const image = hasModalities ? modalities.includes('image') : undefined;
        const file = nativeFile || canText ? true : hasModalities ? false : undefined;
        const search = hasNativeSearch(info);
        const snapshot = {
            provider,
            model,
            image,
            file,
            ...(nativeFile ? { fileMode: 'native' } : canText ? { fileMode: 'text' } : {}),
            search,
            searchMode: search === true ? 'native' : search === false ? 'host' : 'unknown',
            checkedAt,
            ...(Object.keys(errors).length === 0 ? {} : { errors }),
        };
        return snapshot;
    };
    const getOrProbe = (provider, model) => {
        const version = settingsVersion?.() ?? 0;
        if (version !== cachedVersion) {
            cache.clear();
            cachedVersion = version;
        }
        const key = `${provider}\u0000${model}`;
        const hit = cache.get(key);
        if (hit !== undefined)
            return hit;
        const pending = probe(provider, model);
        cache.set(key, pending);
        return pending;
    };
    const forModel = async (provider, model) => {
        if (provider === undefined || model === undefined)
            return current();
        const p = text(provider);
        const m = text(model);
        if (p === '' || m === '')
            return undefined;
        return getOrProbe(p, m);
    };
    const current = async () => {
        const selection = resolveModel();
        if (selection?.provider === undefined || selection.model === undefined)
            return undefined;
        return forModel(selection.provider, selection.model);
    };
    return {
        current,
        forModel,
        supportsImage: async () => (await current())?.image,
        clear: () => { cache.clear(); },
    };
}
