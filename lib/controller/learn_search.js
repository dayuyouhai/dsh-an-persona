import { LEARN_ERROR } from '../core/learn.js';
import { block } from '../llm/prompt_blocks.js';
const MAX_HITS = 8;
const MAX_QUERY = 120;
export const MAX_SEARCH_CONTENT = 20_000;
function textOf(value) {
    return typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : '';
}
function publicHost(hostname) {
    const host = hostname.toLowerCase().replace(/^\[|\]$/gu, '');
    if (host === '' || host === 'localhost' || host === '0.0.0.0' || host === '127.0.0.1' || host === '::1')
        return false;
    if (host === 'example.com' || host === 'example.org' || host === 'example.net')
        return false;
    if (host.endsWith('.local'))
        return false;
    const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/u);
    if (ipv4 !== null) {
        const a = Number(ipv4[1]);
        const b = Number(ipv4[2]);
        if (a === 0 || a === 10 || a === 127)
            return false;
        if (a === 169 && b === 254)
            return false;
        if (a === 172 && b >= 16 && b <= 31)
            return false;
        if (a === 192 && b === 168)
            return false;
        if (a === 100 && b >= 64 && b <= 127)
            return false;
    }
    return host.includes('.') || host.includes(':');
}
const PLACEHOLDER_TITLE = /未附链接|原文未附|(?:门户|链接|地址|来源|URL|url)[^，。；\n]{0,8}占位|网络搜索结果摘要|搜索结果摘要|检索结果摘要/u;
function httpUrl(raw) {
    try {
        const url = new URL(raw);
        if (url.protocol !== 'http:' && url.protocol !== 'https:')
            return undefined;
        if (!publicHost(url.hostname))
            return undefined;
        if (url.pathname.replace(/\/+$/u, '') === '' && url.search === '')
            return undefined;
        return url.toString();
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
        const title = textOf(row['title']);
        if (PLACEHOLDER_TITLE.test(title))
            continue;
        seen.add(url);
        const snippet = textOf(row['snippet'] ?? row['summary'] ?? row['description'] ?? row['content']);
        const quote = textOf(row['quote'] ?? row['snippet'] ?? row['summary'] ?? row['description'] ?? row['content']);
        const publishedAt = textOf(row['publishedAt'] ?? row['published_at']);
        hits.push({
            title: title === '' ? new URL(url).host : title.slice(0, 160),
            url,
            ...(snippet === '' ? {} : { snippet: snippet.slice(0, 800) }),
            ...(quote === '' ? {} : { quote: quote.slice(0, 500) }),
            ...(publishedAt === '' ? {} : { publishedAt }),
        });
        if (hits.length >= MAX_HITS)
            break;
    }
    return hits;
}
const OFFICIAL_SEARCH_PROVIDER_ID = 'deepseek-search-api';
function officialProvider(web) {
    if (typeof web !== 'object' || web === null)
        return undefined;
    const providers = web['searchProviders'];
    if (!(providers instanceof Map))
        return undefined;
    const provider = providers.get(OFFICIAL_SEARCH_PROVIDER_ID);
    return typeof provider === 'object' && provider !== null ? provider : undefined;
}
export function createOfficialSearchPort(deps) {
    return async (raw) => {
        const query = raw.replace(/\s+/gu, ' ').trim().slice(0, MAX_QUERY);
        if (query === '')
            return { ok: false, code: LEARN_ERROR.noText, message: '没有可搜的关键字', kind: 'config' };
        const startedAt = Date.now();
        const traceFailure = (message) => {
            if (deps.trace === undefined)
                return;
            try {
                deps.trace({
                    material: `搜索「${query}」`,
                    system: '',
                    user: `官方 DeepSeek 搜索：${query}`,
                    raw: message,
                    reasoning: '',
                    ms: Date.now() - startedAt,
                    model: OFFICIAL_SEARCH_PROVIDER_ID,
                });
            }
            catch {
            }
        };
        const fail = (code, message, kind) => {
            traceFailure(message);
            return { ok: false, code, message, kind, model: OFFICIAL_SEARCH_PROVIDER_ID };
        };
        let web;
        try {
            web = deps.web();
        }
        catch (error) {
            return fail(LEARN_ERROR.noSearch, `拿不到 DSH web 服务：${error instanceof Error ? error.message : String(error)}`, 'config');
        }
        const provider = officialProvider(web);
        if (provider === undefined) {
            return fail(LEARN_ERROR.noSearch, `DSH 没有注册官方搜索 provider「${OFFICIAL_SEARCH_PROVIDER_ID}」；请先确认官方 DeepSeek 搜索可用。`, 'config');
        }
        try {
            if (provider.available?.() === false) {
                return fail(LEARN_ERROR.noSearch, `官方搜索 provider「${OFFICIAL_SEARCH_PROVIDER_ID}」当前不可用；检查 DSH 账号或 DEEPSEEK_API_KEY。`, 'config');
            }
            if (provider.ready !== undefined && (await provider.ready()) === false) {
                return fail(LEARN_ERROR.noSearch, `官方搜索 provider「${OFFICIAL_SEARCH_PROVIDER_ID}」没有搜索凭据；检查 DSH 账号或 DEEPSEEK_API_KEY。`, 'config');
            }
            if (provider.search === undefined) {
                return fail(LEARN_ERROR.searchFailed, `官方搜索 provider「${OFFICIAL_SEARCH_PROVIDER_ID}」没有 search 方法。`, 'unavailable');
            }
            const result = await provider.search({ query, maxResults: MAX_HITS });
            const row = typeof result === 'object' && result !== null ? result : {};
            const sources = Array.isArray(row['sources']) ? row['sources'] : [];
            const hits = normalizeSearchHits(sources.map((source) => {
                const item = typeof source === 'object' && source !== null ? source : {};
                return {
                    url: item.url,
                    title: item.title,
                    snippet: item.snippet,
                    quote: item.snippet ?? item.summary,
                    summary: item.summary,
                    publishedAt: item.publishedAt,
                };
            }));
            if (hits.length === 0) {
                return fail(LEARN_ERROR.emptyPage, '官方 DeepSeek 搜索没有返回可核验的文章页来源。', 'miss');
            }
            const content = textOf(row['content']).slice(0, MAX_SEARCH_CONTENT);
            return {
                ok: true,
                hits,
                ...(content === '' ? {} : { content }),
                model: OFFICIAL_SEARCH_PROVIDER_ID,
            };
        }
        catch (error) {
            return fail(LEARN_ERROR.searchFailed, `官方 DeepSeek 搜索失败：${error instanceof Error ? error.message : String(error)}。`, 'unavailable');
        }
    };
}
const NATIVE_SEARCH_SYSTEM = [
    '你是一个联网检索器。必须使用当前模型可用的联网搜索工具检索用户给出的关键词，',
    '只根据这次检索的结果回答；不得用模型记忆补充，不得编造。',
    '只返回一个 JSON 对象，不要解释、不要 Markdown 围栏：',
    '成功：{"status":"ok","sources":[{"id":1,"title":"...","url":"https://...","quote":"来源里能支撑结论的原句或原段"}],"content":"只概括 sources 的客观摘要"}',
    '没搜到：{"status":"no-source","sources":[],"content":""}',
    '规则：',
    '1. status 只能是 "ok" 或 "no-source"。',
    '2. status="ok" 时 sources 至少 1 条、最多 8 条；id 从 1 开始连续编号；url 必须是具体文章页的 http(s) 地址（带路径或查询参数），不能是网站首页；',
    '   quote 必须是该来源里的原句/原段，不得改写；content 不得加入 sources 之外的事实。',
    '3. status="no-source" 时 sources 和 content 都必须为空；不要用记忆写一段来凑。',
    '4. 不得编造 URL、标题、引文、日期、数字；不得用首页或“占位”链接凑来源。找不到就老实返回 no-source。',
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
function contractFailure(modelLabel, why) {
    return {
        ok: false,
        code: LEARN_ERROR.searchFailed,
        kind: 'contract',
        message: `${modelLabel}的联网搜索没有按契约返回：${why}`,
    };
}
function nativeSearchOutcome(raw, modelLabel) {
    const parsed = parseSearchJson(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return contractFailure(modelLabel, '输出不是可解析的 JSON');
    }
    const row = parsed;
    const status = textOf(row['status']);
    const hits = normalizeSearchHits(row['sources'] ?? row['results']);
    const content = textOf(row['content']).slice(0, MAX_SEARCH_CONTENT);
    if (status === '' && hits.length === 0 && content !== '') {
        return {
            ok: false,
            code: LEARN_ERROR.emptyPage,
            kind: 'miss',
            message: `${modelLabel}只返回了摘要，没有可核验的来源。`,
        };
    }
    const normalizedStatus = status === 'ok' || status === 'no-source'
        ? status
        : status === '' && hits.length > 0
            ? 'ok'
            : '';
    if (normalizedStatus === '')
        return contractFailure(modelLabel, 'status 不是 ok/no-source');
    if (normalizedStatus === 'no-source') {
        if (hits.length > 0 || content !== '') {
            return contractFailure(modelLabel, 'status=no-source 却带了 sources 或 content');
        }
        return {
            ok: false,
            code: LEARN_ERROR.emptyPage,
            kind: 'miss',
            message: `${modelLabel}没有搜到可核验的来源。`,
        };
    }
    if (hits.length === 0)
        return contractFailure(modelLabel, 'status=ok 但 sources 为空');
    if (hits.some((hit) => hit.quote === undefined)) {
        return contractFailure(modelLabel, '有来源缺少 quote');
    }
    return {
        ok: true,
        hits,
        ...(content === '' ? {} : { content }),
        model: modelLabel,
    };
}
export function createRoutedSearchPort(deps) {
    return async (raw) => {
        const query = raw.replace(/\s+/gu, ' ').trim().slice(0, MAX_QUERY);
        if (query === '')
            return { ok: false, code: LEARN_ERROR.noText, message: '没有可搜的关键字', kind: 'config' };
        if (deps.useOfficial?.() === true) {
            if (deps.official === undefined) {
                return {
                    ok: false,
                    code: LEARN_ERROR.noSearch,
                    kind: 'config',
                    message: '已开启官方 DeepSeek 搜索，但插件没有拿到 DSH web 服务；请检查 DSH 官方搜索是否可用。',
                };
            }
            return deps.official(query);
        }
        const startedAt = Date.now();
        const userText = `请联网搜索并返回结果：${query}`;
        const traceFailure = (input) => {
            if (deps.trace === undefined)
                return;
            try {
                deps.trace({
                    material: `搜索「${query}」`,
                    system: input.system,
                    user: input.user,
                    raw: input.raw,
                    reasoning: input.reasoning,
                    ms: Date.now() - startedAt,
                    ...(input.model === undefined || input.model === '' ? {} : { model: input.model }),
                });
            }
            catch {
            }
        };
        let result;
        try {
            result = await deps.infer.run({
                purpose: 'search',
                systemBlocks: [block('search.system', NATIVE_SEARCH_SYSTEM)],
                blocks: [block('search.query', userText)],
                temperature: 0.2,
            });
        }
        catch (error) {
            traceFailure({ system: NATIVE_SEARCH_SYSTEM, user: userText, raw: '', reasoning: '' });
            return {
                ok: false,
                code: LEARN_ERROR.searchFailed,
                kind: 'unavailable',
                message: `联网搜索失败：${error instanceof Error ? error.message : String(error)}。`,
            };
        }
        if (!result.ok) {
            traceFailure({
                system: result.system || NATIVE_SEARCH_SYSTEM,
                user: result.user === '' ? userText : result.user,
                raw: '',
                reasoning: '',
            });
            return {
                ok: false,
                code: result.reason === 'no-model' ? LEARN_ERROR.noModel : LEARN_ERROR.noSearch,
                kind: 'unavailable',
                message: result.reason === 'no-model'
                    ? '没有可用的模型，本次未发起任何搜索。'
                    : '模型槽忙，本次未发起搜索。',
            };
        }
        if (result.stop !== undefined) {
            traceFailure({
                system: result.system || NATIVE_SEARCH_SYSTEM,
                user: result.user,
                raw: result.text,
                reasoning: result.reasoning,
                model: result.model,
            });
            return {
                ok: false,
                code: LEARN_ERROR.searchFailed,
                kind: 'unavailable',
                model: result.model,
                message: `${result.model} 的联网搜索超时（${result.stop}），没有拿到完整结果。`,
            };
        }
        const outcome = nativeSearchOutcome(result.text, result.model);
        if (!outcome.ok) {
            traceFailure({
                system: result.system || NATIVE_SEARCH_SYSTEM,
                user: result.user === '' ? userText : result.user,
                raw: result.text,
                reasoning: result.reasoning,
                model: result.model,
            });
        }
        return outcome;
    };
}
