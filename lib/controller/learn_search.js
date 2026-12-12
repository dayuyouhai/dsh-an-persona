import { LEARN_ERROR } from '../core/learn.js';
import { block } from '../llm/prompt_blocks.js';
const MAX_HITS = 8;
const MAX_QUERY = 120;
const SEARCH_TIMEOUT_MS = 60_000;
export const MAX_SEARCH_CONTENT = 20_000;
const RAW_PROVIDER_IDS = ['dsh-zh-web', 'deepseek-official'];
const LEGACY_MAIN_SEARCH_PROVIDER = 'dsh-persona-main-search';
function providerAlive(provider) {
    if (typeof provider.search !== 'function')
        return false;
    try {
        return provider.available === undefined || provider.available() !== false;
    }
    catch {
        return false;
    }
}
function selectedProviderId(service) {
    try {
        const id = service.config?.searchProvider?.get?.();
        if (typeof id === 'string' && id !== '')
            return id;
    }
    catch {
    }
    return service.searchProviderId;
}
function rawProviders(service) {
    const providers = service.searchProviders;
    if (!(providers instanceof Map))
        return [];
    const out = [];
    const push = (provider) => {
        if (provider !== undefined && providerAlive(provider) && !out.includes(provider))
            out.push(provider);
    };
    for (const id of RAW_PROVIDER_IDS)
        push(providers.get(id));
    for (const [id, provider] of providers) {
        if (id !== LEGACY_MAIN_SEARCH_PROVIDER)
            push(provider);
    }
    return out;
}
function textOf(value) {
    return typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : '';
}
function httpUrl(raw) {
    try {
        const url = new URL(raw);
        return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
    }
    catch {
        return undefined;
    }
}
export function normalizeSearchHits(raw) {
    if (!Array.isArray(raw))
        return [];
    const hits = [];
    const seen = new Set();
    for (const item of raw) {
        if (typeof item !== 'object' || item === null)
            continue;
        const row = item;
        const url = httpUrl(textOf(row['url'] ?? row['link']));
        if (url === undefined || seen.has(url))
            continue;
        seen.add(url);
        const title = textOf(row['title']);
        const snippet = textOf(row['snippet'] ?? row['summary'] ?? row['description'] ?? row['content']);
        const publishedAt = textOf(row['publishedAt'] ?? row['published_at']);
        hits.push({
            title: title === '' ? new URL(url).host : title.slice(0, 160),
            url,
            ...(snippet === '' ? {} : { snippet: snippet.slice(0, 800) }),
            ...(publishedAt === '' ? {} : { publishedAt }),
        });
        if (hits.length >= MAX_HITS)
            break;
    }
    return hits;
}
function hitsOf(payload) {
    if (typeof payload !== 'object' || payload === null)
        return [];
    const row = payload;
    return normalizeSearchHits(row['sources'] ?? row['results']);
}
export function createHostSearchPort(get, options = {}) {
    return async (raw) => {
        const query = raw.replace(/\s+/gu, ' ').trim().slice(0, MAX_QUERY);
        if (query === '')
            return { ok: false, code: LEARN_ERROR.noText, message: '没有可搜的关键字' };
        let service;
        try {
            const candidate = get('web');
            if (typeof candidate === 'object' && candidate !== null)
                service = candidate;
        }
        catch {
            service = undefined;
        }
        if (service === undefined) {
            return {
                ok: false,
                code: LEARN_ERROR.noSearch,
                message: '宿主没有提供联网搜索（web 服务）；这是宿主能力，插件不内置固定源',
            };
        }
        const rawMode = options.raw === true;
        const providers = rawMode ? rawProviders(service) : [];
        const selected = selectedProviderId(service);
        const canUseDefault = typeof service.search === 'function' && selected !== LEGACY_MAIN_SEARCH_PROVIDER;
        if (!rawMode && !canUseDefault) {
            return {
                ok: false,
                code: LEARN_ERROR.noSearch,
                message: '宿主没有提供联网搜索（web 服务）；这是宿主能力，插件不内置固定源',
            };
        }
        if (rawMode && providers.length === 0 && !canUseDefault) {
            return {
                ok: false,
                code: LEARN_ERROR.noSearch,
                message: '宿主没有可用的原始搜索后端；天气不跟随默认模型合成搜索结果',
            };
        }
        let payload;
        let emptyPayload;
        try {
            if (providers.length > 0) {
                let lastError;
                for (const provider of providers) {
                    try {
                        const candidate = await provider.search({ query, maxResults: MAX_HITS }, AbortSignal.timeout(SEARCH_TIMEOUT_MS));
                        if (hitsOf(candidate).length > 0) {
                            payload = candidate;
                            break;
                        }
                        emptyPayload ??= candidate;
                    }
                    catch (error) {
                        lastError = error;
                    }
                }
                if (payload === undefined && emptyPayload !== undefined)
                    payload = emptyPayload;
                if (payload === undefined && lastError !== undefined)
                    throw lastError;
            }
            else {
                payload = await service.search({ query, maxResults: MAX_HITS }, AbortSignal.timeout(SEARCH_TIMEOUT_MS));
            }
        }
        catch (error) {
            const aborted = error instanceof Error
                && (error.name === 'AbortError' || /abort|aborted|超时|timeout/i.test(error.message));
            return {
                ok: false,
                code: LEARN_ERROR.searchFailed,
                message: aborted
                    ? `搜索超过 ${Math.round(SEARCH_TIMEOUT_MS / 1000)} 秒还没返回，先算这次失败；稍后可以再点「学一个」`
                    : `搜索失败：${error instanceof Error ? error.message : String(error)}`,
            };
        }
        if (typeof payload !== 'object' || payload === null) {
            return { ok: false, code: LEARN_ERROR.searchFailed, message: '搜索服务返回了无法识别的内容' };
        }
        const row = payload;
        const hits = normalizeSearchHits(row['sources'] ?? row['results']);
        const content = textOf(row['content']).slice(0, MAX_SEARCH_CONTENT);
        if (hits.length === 0) {
            return { ok: false, code: LEARN_ERROR.emptyPage, message: `「${query}」没有搜到可核验的来源` };
        }
        return { ok: true, hits, ...(content === '' ? {} : { content }) };
    };
}
const NATIVE_SEARCH_SYSTEM = [
    '你是一个联网检索器。必须使用当前模型可用的联网搜索工具检索用户给出的关键词。',
    '只返回一个 JSON 对象，不要解释、不要 Markdown 围栏：',
    '{"sources":[{"title":"...","url":"https://...","snippet":"..."}],"content":"可选的一段摘要"}',
    '要求：sources 最多 8 条；url 必须是 http(s) 地址；找不到就返回 {"sources":[]}；不得编造。',
    '没有可核验来源时不要用模型记忆补 content；content 只能概括 sources 里已有的内容。',
].join('\n');
function parseSearchJson(raw) {
    const trimmed = raw.trim();
    if (trimmed === '')
        return undefined;
    try {
        return JSON.parse(trimmed);
    }
    catch {
    }
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/u);
    if (fenced === null || typeof fenced[1] !== 'string')
        return undefined;
    try {
        return JSON.parse(fenced[1].trim());
    }
    catch {
        return undefined;
    }
}
function nativeSearchOutcome(raw, modelLabel) {
    const parsed = parseSearchJson(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return {
            ok: false,
            code: LEARN_ERROR.searchFailed,
            message: `${modelLabel}的原生联网搜索没有返回可解析的 JSON。`,
        };
    }
    const row = parsed;
    const hits = normalizeSearchHits(row['sources'] ?? row['results']);
    const content = textOf(row['content']).slice(0, MAX_SEARCH_CONTENT);
    if (hits.length === 0) {
        return {
            ok: false,
            code: LEARN_ERROR.emptyPage,
            message: `${modelLabel}的原生联网搜索没有返回可核验的来源。`,
        };
    }
    return { ok: true, hits, ...(content === '' ? {} : { content }) };
}
export function createRoutedSearchPort(deps) {
    return async (raw) => {
        const query = raw.replace(/\s+/gu, ' ').trim().slice(0, MAX_QUERY);
        if (query === '')
            return { ok: false, code: LEARN_ERROR.noText, message: '没有可搜的关键字' };
        let result;
        try {
            result = await deps.infer.run({
                purpose: 'search',
                systemBlocks: [block('search.system', NATIVE_SEARCH_SYSTEM)],
                blocks: [block('search.query', `请联网搜索并返回结果：${query}`)],
                temperature: 0.2,
            });
        }
        catch (error) {
            return {
                ok: false,
                code: LEARN_ERROR.searchFailed,
                message: `联网搜索失败：${error instanceof Error ? error.message : String(error)}。`,
            };
        }
        if (!result.ok) {
            return {
                ok: false,
                code: result.reason === 'no-model' ? LEARN_ERROR.noModel : LEARN_ERROR.noSearch,
                message: result.reason === 'no-model'
                    ? '没有可用的模型，本次未发起任何搜索。'
                    : '模型槽忙，本次未发起搜索。',
            };
        }
        if (result.stop !== undefined) {
            return {
                ok: false,
                code: LEARN_ERROR.searchFailed,
                message: `${result.model} 的联网搜索超时（${result.stop}），没有拿到完整结果。`,
            };
        }
        return nativeSearchOutcome(result.text, result.model);
    };
}
