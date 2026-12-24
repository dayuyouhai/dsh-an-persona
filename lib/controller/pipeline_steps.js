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
    if (input.port === undefined) {
        return { note: '（这一轮没有可用的联网搜索）', stop: true, rounds: input.rounds };
    }
    if (input.lastSearch !== undefined) {
        return { note: '（一轮只查一次外面；先用已经拿到的结果回答。）', stop: true, rounds: input.rounds };
    }
    if (input.rounds >= input.hardCeil) {
        return { note: STOP_HINTS.ceiling, stop: true, rounds: input.rounds };
    }
    const rounds = input.rounds + 1;
    let one;
    try {
        one = await input.port.searchOnce(input.intent.query);
    }
    catch (error) {
        return {
            note: `（联网搜索没成功：${error instanceof Error ? error.message : String(error)}）`,
            stop: true,
            rounds,
        };
    }
    if (!one.ok) {
        return {
            note: `（联网搜索没成功：${one.message ?? one.code}）`,
            stop: true,
            rounds,
            lastSearch: one,
        };
    }
    const webPack = webPackOf(one.query, one.outcome);
    return {
        note: `【我搜到的网页 · ${webPack.items.length} 条】`,
        stop: false,
        rounds,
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
            lastSearch: input.lastSearch,
            rounds: input.rounds,
            hardCeil: input.hardCeil,
        });
        return {
            notes: step.note === undefined ? [] : [step.note],
            rounds: step.rounds,
            calls: input.calls,
            stopPushed: input.stopPushed,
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
