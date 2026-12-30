import { OWNER_SCOPE } from '../core/scope.js';
import { webPackOf } from '../core/search_types.js';
import { STOP_HINTS } from './pipeline_types.js';
export async function runCallStep(input) {
    const notes = [];
    let key;
    try {
        key = `call|${input.call.name}|${JSON.stringify(input.call.args ?? {})}`;
    }
    catch {
        key = `call|${input.call.name}|{}`;
    }
    if (key.length > 400)
        key = key.slice(0, 400);
    let stop = '';
    if (input.seen.has(key))
        stop = 'duplicate';
    else if (input.rounds + input.calls >= input.hardCeil)
        stop = 'ceiling';
    if (stop !== '') {
        if (input.stopPushed < 2) {
            const stopPushed = input.stopPushed + 1;
            notes.push(stopPushed === 1 ? STOP_HINTS[stop] : STOP_HINTS.ceilingFinal);
            return { notes, calls: input.calls, stopPushed, stop: false };
        }
        return { notes, calls: input.calls, stopPushed: input.stopPushed, stop: true };
    }
    input.seen.add(key);
    const calls = input.calls + 1;
    if (input.runAction === undefined) {
        const line = '（没有可用的动作执行器）';
        notes.push(line);
        return {
            notes,
            action: { name: input.call.name, ok: false, line },
            calls,
            stopPushed: input.stopPushed,
            stop: true,
        };
    }
    notes.push(`【我调的第 ${calls} 次 · ${input.call.name}】`);
    const result = await input.runAction(input.call.name, input.call.args ?? {}, {
        scope: input.scope ?? OWNER_SCOPE,
        turnId: input.turnId,
        now: input.now,
    });
    notes.push(result.line);
    return {
        notes,
        action: { name: input.call.name, ok: result.ok, line: result.line },
        calls,
        stopPushed: input.stopPushed,
        stop: false,
    };
}
export async function runSearchStep(input) {
    const stopPushed = input.stopPushed ?? 0;
    if (input.port === undefined) {
        return { note: '（这一轮没有可用的联网搜索）', stop: true, rounds: input.rounds, stopPushed };
    }
    const key = `search|${input.intent.query.replace(/\s+/gu, ' ').trim().toLowerCase()}`;
    const stopLater = (note) => stopPushed < 2
        ? { note, stop: false, rounds: input.rounds, stopPushed: stopPushed + 1 }
        : { note: STOP_HINTS.ceilingFinal, stop: true, rounds: input.rounds, stopPushed };
    if (input.seen?.has(key) === true)
        return stopLater(STOP_HINTS.duplicate);
    if (input.rounds >= input.hardCeil)
        return stopLater(STOP_HINTS.ceiling);
    input.seen?.add(key);
    const rounds = input.rounds + 1;
    let one;
    try {
        one = await input.port.searchOnce(input.intent.query);
    }
    catch (error) {
        return {
            note: `（联网搜索没成功：${error instanceof Error ? error.message : String(error)}）`,
            stop: false,
            rounds,
            stopPushed,
        };
    }
    if (!one.ok) {
        return {
            note: `（联网搜索没成功：${one.message ?? one.code}）`,
            stop: false,
            rounds,
            stopPushed,
        };
    }
    const webPack = webPackOf(one.query, one.outcome);
    return {
        note: `【我搜到的网页 · ${webPack.items.length} 条】`,
        stop: false,
        rounds,
        stopPushed,
        lastSearch: one,
        webPack,
    };
}
export async function runToolStep(input) {
    if (input.kind === 'search') {
        if (input.search === undefined)
            return { notes: ['（这次 search 没写要查什么）'], rounds: input.rounds, calls: input.calls, stopPushed: input.stopPushed, stop: true };
        const step = await runSearchStep({
            intent: input.search,
            port: input.port,
            seen: input.seen,
            stopPushed: input.stopPushed,
            rounds: input.rounds,
            hardCeil: input.hardCeil,
        });
        return {
            notes: step.note === undefined ? [] : [step.note],
            rounds: step.rounds,
            calls: input.calls,
            stopPushed: step.stopPushed,
            ...(step.lastSearch === undefined ? {} : { lastSearch: step.lastSearch }),
            ...(step.webPack === undefined ? {} : { webPack: step.webPack }),
            stop: step.stop,
        };
    }
    if (input.call === undefined)
        return { notes: [], rounds: input.rounds, calls: input.calls, stopPushed: input.stopPushed, stop: true };
    const step = await runCallStep({ ...input, call: input.call });
    return {
        notes: step.notes,
        ...(step.action === undefined ? {} : { action: step.action }),
        rounds: input.rounds,
        calls: step.calls,
        stopPushed: step.stopPushed,
        stop: step.stop,
    };
}
const SEARCH_LEAD = '(?:(?:那|嗯|好|行|可以|请|你|您|麻烦|帮我|给我|替我|再|先|快|去|来|那就|顺便|也|能不能|能否|可不可以|能|就)+[\\s，,：:]*)*';
const SEARCH_VERB = '(?:联网搜索|联网搜|联网查|上网搜索|上网搜|上网查|网上搜|网上查|搜索|搜一搜|搜一下|搜下|搜搜|搜|search\\s+for|search|google|look\\s+up)';
const SEARCH_SUFFIX = '(?:[\\s，,：:]*(?:一下|一搜|下|看看|看|个|点))?';
const SEARCH_REQUEST = new RegExp(`^${SEARCH_LEAD}${SEARCH_VERB}${SEARCH_SUFFIX}[\\s，,：:]*(.+)$`, 'isu');
const NOT_SEARCH_QUERY = /^(?:结果|功能|引擎|框|按钮|记录|历史|页面?|界面|设置|开关|条|到|不|没|失败|报错|出错|问题|呢|吗|了|的|过|是|results?|engine|box|bar|function|button|not|is|are|was|were|failed|didn't)/iu;
export function directSearchQuery(text) {
    const said = text.trim();
    if (said === '')
        return undefined;
    const matched = said.match(SEARCH_REQUEST);
    if (matched === null)
        return undefined;
    const tail = matched[1];
    if (tail === undefined)
        return undefined;
    let query = tail.trim().replace(/[\s？?。.!！~～]+$/u, '').trim();
    query = query.replace(/(?:吧|呗|好吗|可以吗|行吗|吗|呢)$/u, '').trim();
    if (query === '' || /^(?:一下|一搜|下|看看|看|个|点)$/u.test(query) || NOT_SEARCH_QUERY.test(query))
        return undefined;
    return query.slice(0, 120);
}
export async function runDirectSearch(input) {
    if (input.port === undefined)
        return undefined;
    const query = directSearchQuery(input.text);
    if (query === undefined)
        return undefined;
    const step = await runSearchStep({ intent: { query }, port: input.port, rounds: 0, hardCeil: 1 });
    return {
        ...(step.lastSearch === undefined ? {} : { lastSearch: step.lastSearch }),
        ...(step.webPack === undefined ? {} : { webPack: step.webPack }),
        ...(step.note === undefined ? {} : { note: step.note }),
    };
}
