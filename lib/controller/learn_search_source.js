import { LEARN_ERROR } from '../core/learn.js';
import { MAX_SEARCH_CONTENT, normalizeSearchHits } from './learn_search.js';
export const SEARCH_SOURCE_TIMEOUT_MS = 20_000;
const MAX_QUERY = 120;
const MAX_SOURCE_HITS = 8;
const MAX_ERROR_BODY = 200;
export function bridgeSearchEndpoint(raw) {
    const trimmed = raw.trim();
    if (trimmed === '')
        return undefined;
    let url;
    try {
        url = new URL(trimmed);
    }
    catch {
        return undefined;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:')
        return undefined;
    if (url.username !== '' || url.password !== '')
        return undefined;
    const path = url.pathname.replace(/\/+$/u, '');
    url.pathname = path.endsWith('/search') ? path : `${path}/search`;
    url.search = '';
    url.hash = '';
    return url.toString();
}
function clip(text, max) {
    return text.length > max ? `${text.slice(0, max)}…` : text;
}
function sourcesOf(payload) {
    const row = typeof payload === 'object' && payload !== null ? payload : {};
    return normalizeSearchHits(Array.isArray(row['sources']) ? row['sources'] : []);
}
export function createBridgeSearchPort(deps) {
    const doFetch = deps.fetchImpl ?? fetch;
    const timeoutMs = deps.timeoutMs ?? SEARCH_SOURCE_TIMEOUT_MS;
    return async (raw) => {
        const query = raw.replace(/\s+/gu, ' ').trim().slice(0, MAX_QUERY);
        if (query === '')
            return { ok: false, code: LEARN_ERROR.noText, message: '没有可搜的关键字', kind: 'config' };
        const startedAt = Date.now();
        const source = deps.source();
        const traceFailure = (message) => {
            if (deps.trace === undefined)
                return;
            try {
                deps.trace({
                    material: `搜索「${query}」`,
                    system: '',
                    user: `桥接搜索源：${query}`,
                    raw: message,
                    reasoning: '',
                    ms: Date.now() - startedAt,
                    ...(source === undefined ? {} : { model: `搜索源 ${source.provider}` }),
                });
            }
            catch {
            }
        };
        const fail = (code, message, kind) => {
            traceFailure(message);
            return {
                ok: false,
                code,
                message,
                kind,
                ...(source === undefined ? {} : { model: `搜索源 ${source.provider}` }),
            };
        };
        if (source === undefined) {
            return fail(LEARN_ERROR.noSearch, '当前搜索目标所属的 provider 没有配置搜索源。', 'config');
        }
        const endpoint = bridgeSearchEndpoint(source.url);
        if (endpoint === undefined) {
            return fail(LEARN_ERROR.noSearch, `搜索源地址不合法（只支持 http/https）：${source.url}`, 'config');
        }
        let response;
        try {
            const headers = {
                'content-type': 'application/json',
                accept: 'application/json',
                'user-agent': 'dsh-persona-learn/1 search-source',
            };
            if (source.key !== '')
                headers.authorization = `Bearer ${source.key}`;
            response = await doFetch(endpoint, {
                method: 'POST',
                redirect: 'follow',
                signal: AbortSignal.timeout(timeoutMs),
                headers,
                body: JSON.stringify({ query, count: MAX_SOURCE_HITS }),
            });
        }
        catch (error) {
            return fail(LEARN_ERROR.searchFailed, `搜索源请求失败：${error instanceof Error ? error.message : String(error)}`, 'unavailable');
        }
        if (!response.ok) {
            let body = '';
            try {
                body = (await response.text()).replace(/\s+/gu, ' ').trim();
            }
            catch {
                body = '';
            }
            const detail = body === '' ? '' : `：${clip(body, MAX_ERROR_BODY)}`;
            return fail(LEARN_ERROR.searchFailed, `搜索源返回 HTTP ${response.status}${detail}`, 'unavailable');
        }
        let payload;
        try {
            payload = await response.json();
        }
        catch (error) {
            return fail(LEARN_ERROR.searchFailed, `搜索源返回的不是 JSON：${error instanceof Error ? error.message : String(error)}`, 'contract');
        }
        const hits = sourcesOf(payload);
        const record = typeof payload === 'object' && payload !== null ? payload : {};
        const contentRaw = typeof record['content'] === 'string' ? record['content'] : '';
        const content = contentRaw.replace(/\s+/gu, ' ').trim().slice(0, MAX_SEARCH_CONTENT);
        if (hits.length === 0) {
            return fail(LEARN_ERROR.emptyPage, '搜索源没有返回可核验的文章页来源。', 'miss');
        }
        return {
            ok: true,
            hits,
            ...(content === '' ? {} : { content }),
            model: `搜索源 ${source.provider}`,
        };
    };
}
export function createBridgeSearchSource(options) {
    const provider = () => options.target()?.provider.trim() ?? '';
    const pick = () => {
        const id = provider();
        if (id === '')
            return undefined;
        return options.sources().find((one) => one.provider === id);
    };
    return {
        provider,
        configured: () => pick() !== undefined,
        port: createBridgeSearchPort({
            source: pick,
            ...(options.trace === undefined ? {} : { trace: options.trace }),
            ...(options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
            ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
        }),
    };
}
