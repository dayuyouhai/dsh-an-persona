export const OFFICIAL_SEARCH_PROVIDER = 'deepseek-search-api';
const VOLATILE_WRITE = Symbol.for('cosmokit.volatile.write');
const originalProviders = new WeakMap();
function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : undefined;
}
function providerRef(web) {
    const config = asRecord(asRecord(web)?.['config'])?.['searchProvider'];
    if (typeof config !== 'object' || config === null)
        return undefined;
    const ref = config;
    return typeof ref.get === 'function' && typeof ref[VOLATILE_WRITE] === 'function' ? ref : undefined;
}
function writeProvider(ref, value) {
    ;
    ref[VOLATILE_WRITE](value);
}
export function currentWebSearchProvider(web) {
    const value = providerRef(web)?.get();
    return typeof value === 'string' && value !== '' ? value : undefined;
}
export function applyOfficialWebSearch(web, enabled) {
    const ref = providerRef(web);
    if (ref === undefined) {
        return enabled
            ? { ok: false, message: 'DSH 没有暴露可写的 web.config.searchProvider，无法把全局搜索切到官方。' }
            : { ok: true };
    }
    try {
        const current = ref.get();
        if (enabled) {
            if (!originalProviders.has(web)) {
                originalProviders.set(web, typeof current === 'string' ? current : undefined);
            }
            if (current !== OFFICIAL_SEARCH_PROVIDER)
                writeProvider(ref, OFFICIAL_SEARCH_PROVIDER);
            return { ok: true, provider: currentWebSearchProvider(web) };
        }
        if (originalProviders.has(web) && current === OFFICIAL_SEARCH_PROVIDER) {
            writeProvider(ref, originalProviders.get(web));
            originalProviders.delete(web);
        }
        return { ok: true, provider: currentWebSearchProvider(web) };
    }
    catch (error) {
        return {
            ok: false,
            message: `切换 DSH 全局搜索 provider 失败：${error instanceof Error ? error.message : String(error)}。`,
        };
    }
}
export function ensureOfficialWebSearch(web) {
    const applied = applyOfficialWebSearch(web, true);
    if (!applied.ok)
        return { ok: false, message: applied.message ?? '无法切换 DSH 全局搜索。' };
    if (applied.provider !== OFFICIAL_SEARCH_PROVIDER) {
        return {
            ok: false,
            message: `DSH 全局搜索 provider 仍是「${applied.provider ?? '未配置'}」，不是官方「${OFFICIAL_SEARCH_PROVIDER}」；请重新打开开关。`,
        };
    }
    const runtime = asRecord(web);
    if (typeof runtime?.search !== 'function') {
        return { ok: false, message: 'DSH web 服务没有 search()，官方搜索无法执行。' };
    }
    return { ok: true, runtime };
}
