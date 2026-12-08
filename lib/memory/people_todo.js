import { activeImpressions, isOpenPending } from '../memory/people_belief.js';
import { localTime } from '../core/time.js';
import { capabilityLines } from '../core/capability_table.js';
export function buildTodos(list, drafts = [], limit = 12) {
    const open = activeImpressions(list).filter((item) => item.closed !== true);
    const pending = open.filter((item) => item.kind === 'pending' && (isOpenPending(item) || item.dueAt !== undefined));
    const todos = pending.map((item) => ({
        id: item.id,
        text: item.text,
        kind: 'todo',
        ...(item.dueAt === undefined ? {} : { dueAt: item.dueAt }),
        ...(item.remindedAt === undefined ? {} : { remindedAt: item.remindedAt }),
    }));
    const props = drafts
        .filter((draft) => {
        if (draft.dueAt === undefined || draft.dueAt === '')
            return true;
        return !list.some((item) => item.kind === 'pending' && item.dueAt === draft.dueAt);
    })
        .map((draft) => ({
        id: draft.id,
        text: draft.text,
        kind: 'draft',
        ...(draft.dueAt === undefined ? {} : { dueAt: draft.dueAt }),
        ...(draft.askedAt === undefined ? {} : { askedAt: draft.askedAt }),
    }));
    return [...todos, ...props].slice(0, limit);
}
export const TODO_SETTLE_RULE = capabilityLines('todo.settle');
export const TODO_INTAKE_RULES = capabilityLines('todo.intake');
export function quoteInTexts(quote, texts) {
    const strip = (text) => text.replace(/\s+/gu, '').replace(/[“”"'‘’「」『』]/gu, '');
    const want = strip(quote);
    if (want === '')
        return false;
    return texts.some((text) => strip(text).includes(want));
}
export function buildTodoBlock(todos, now = Date.now()) {
    if (todos.length === 0)
        return '';
    const lines = todos.map((todo, index) => {
        const tag = todo.kind === 'draft'
            ? todo.askedAt !== undefined
                ? '［等我问·问过了］'
                : '［等我问］'
            : todo.dueAt !== undefined
                ? '［到点提］'
                : '［事］';
        const due = todo.dueAt === undefined
            ? ''
            : todo.dueAt === todo.remindedAt
                ? `（${localTime(todo.dueAt, now)} 那次已经提过了）`
                : `（约好 ${localTime(todo.dueAt, now)} 提一句）`;
        return `${index + 1}. ${tag}${todo.text}${due}`;
    });
    return [
        '',
        '现在挂在我这儿的事（背景，不是这一轮的任务清单；要指哪条就报编号，不要抄原文）：',
        ...lines,
        '',
        '这些只是背景：只在他这句话说到时才动，不要主动推进，也不要每轮提醒。',
        '他这句话如果是在了结其中某些事（「办完了」「不用记了」「这些都清了」「别挂着了」），',
        '把编号填进 settle。',
        ...TODO_SETTLE_RULE,
        '',
        '带［等我问］的是我打算记、还没问出口的：只问一条，别重复问；他点头了就填 confirm，',
        '他摇头就填 settle。带［到点提］的只是约好到点说一句，不是每轮都要催。',
    ].join('\n');
}
export function pickRefs(todos, refs) {
    if (refs === undefined)
        return [];
    const out = [];
    for (const n of refs) {
        const hit = todos[n - 1];
        if (hit !== undefined && !out.includes(hit))
            out.push(hit);
    }
    return out;
}
export function planTodoWrites(todos, output) {
    const settle = pickRefs(todos, output.settle);
    const settledIds = new Set(settle.map((item) => item.id));
    const confirm = pickRefs(todos, output.confirm).filter((item) => item.kind === 'draft' && !settledIds.has(item.id));
    const confirmedIds = new Set(confirm.map((item) => item.id));
    const ask = pickRefs(todos, output.ask).filter((item) => item.kind === 'draft' && !settledIds.has(item.id) && !confirmedIds.has(item.id));
    const remind = [];
    const draft = [];
    const addDraft = (entry) => {
        const existing = draft.findIndex((item) => item.text === entry.text);
        if (existing < 0)
            draft.push(entry);
        else
            draft[existing] = { ...draft[existing], ...entry };
    };
    for (const entry of output.remind ?? []) {
        const at = Date.parse(entry.at);
        if (!Number.isFinite(at))
            continue;
        const iso = new Date(at).toISOString();
        if (entry.no === undefined) {
            const text = (entry.text ?? '').trim();
            if (text === '')
                continue;
            addDraft({
                text,
                at: iso,
                ...(entry.quote === undefined ? {} : { quote: entry.quote }),
                action: '到点说一句',
                done: '说出来',
            });
            continue;
        }
        const hit = todos[entry.no - 1];
        if (hit === undefined || settledIds.has(hit.id))
            continue;
        if (hit.kind === 'draft') {
            addDraft({ text: hit.text, at: iso });
            continue;
        }
        const existing = remind.findIndex((item) => item.id === hit.id);
        if (existing >= 0)
            remind[existing] = { id: hit.id, at: iso };
        else
            remind.push({ id: hit.id, at: iso });
    }
    for (const entry of output.commitment ?? []) {
        const text = entry.text.trim();
        const quote = entry.quote.trim();
        const action = entry.action.trim();
        const done = entry.done.trim();
        if (text === '' || quote === '' || action === '' || done === '')
            continue;
        const why = `他说：${quote}；我要做：${action}；算完：${done}`;
        addDraft({ text, quote, action, done, why });
    }
    return {
        settle: settle.map((item) => item.id),
        confirm: confirm.map((item) => item.id),
        ask: ask.map((item) => item.id),
        remind,
        draft,
    };
}
export function pendingProposals(drafts) {
    return drafts.filter((draft) => draft.askedAt === undefined && draft.quote !== undefined && draft.quote !== '');
}
