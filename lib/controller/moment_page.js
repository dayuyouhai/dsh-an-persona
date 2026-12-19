import { localDay } from '../core/time.js';
const LABELS = {
    todo: '待办',
    event: '事件',
    thought: '念头',
    thread: '线索',
    stance: '立场',
    imagine: '想象',
    learn: '学问',
};
const PENDING_LABEL = '待确认';
const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 7;
const TODAY_SHARE = 3;
function clean(text) {
    return typeof text === 'string' ? text.trim() : '';
}
function atMs(at) {
    const ms = Date.parse(at);
    return Number.isFinite(ms) ? ms : Number.NaN;
}
function withSaid(entry, input) {
    const mark = input.said?.(entry.id);
    if (mark === undefined || typeof mark.at !== 'string' || mark.at === '')
        return entry;
    return { ...entry, saidAt: mark.at, saidTimes: mark.times > 0 ? mark.times : 1 };
}
function todoEntry(item, input) {
    if (item.kind === 'todo' && item.dueAt !== undefined)
        return undefined;
    const text = clean(item.text);
    if (text === '')
        return undefined;
    const pending = item.kind === 'draft' || item.dueAt === undefined;
    return withSaid({
        id: `todo:${item.id}`,
        source: 'todo',
        label: pending ? PENDING_LABEL : LABELS.todo,
        text,
        at: item.dueAt ?? item.askedAt ?? '',
        pending,
    }, input);
}
function eventEntry(event, input) {
    const text = clean(event.title);
    if (text === '')
        return undefined;
    return withSaid({ id: `event:${event.id}`, source: 'event', label: LABELS.event, text, at: event.at, pending: false }, input);
}
function mindEntry(entry, input) {
    if (entry.kind !== 'thought' && entry.kind !== 'thread' && entry.kind !== 'stance' && entry.kind !== 'imagine')
        return undefined;
    if (entry.supersededBy !== undefined || entry.settledAt !== undefined)
        return undefined;
    const text = clean(entry.text);
    if (text === '')
        return undefined;
    return withSaid({ id: `${entry.kind}:${entry.id}`, source: entry.kind, label: LABELS[entry.kind], text, at: entry.lastAt, pending: false }, input);
}
function learnEntry(entry, input) {
    if (entry.supersededBy !== undefined || entry.droppedAt !== undefined)
        return undefined;
    const digest = entry.kind === 'digest';
    if (!digest && clean(entry.insight) === '')
        return undefined;
    const text = clean(entry.title) || clean(entry.content);
    if (text === '')
        return undefined;
    return withSaid({ id: `learn:${entry.id}`, source: 'learn', label: LABELS.learn, text, at: entry.at, pending: false }, input);
}
function pickSome(items, count, random) {
    if (count <= 0 || items.length === 0)
        return [];
    const pool = [...items];
    const picked = [];
    const size = Math.min(count, pool.length);
    for (let index = 0; index < size; index += 1) {
        const raw = Math.floor(random() * pool.length);
        const at = Math.max(0, Math.min(pool.length - 1, raw));
        const [one] = pool.splice(at, 1);
        if (one !== undefined)
            picked.push(one);
    }
    return picked;
}
function pickPreferringFresh(items, count, blocked, random) {
    if (count <= 0)
        return [];
    const untouched = items.filter((entry) => !blocked.has(entry.id));
    const used = items.filter((entry) => blocked.has(entry.id));
    const picked = pickSome(untouched, count, random);
    if (picked.length < count)
        picked.push(...pickSome(used, count - picked.length, random));
    return picked;
}
export function buildMomentPage(input) {
    const now = input.now;
    const limit = Math.max(1, Math.min(5, Math.round(input.limit ?? 5)));
    const random = input.random ?? Math.random;
    const blocked = new Set(input.blocked ?? []);
    const pending = [];
    for (const item of input.todos) {
        const entry = todoEntry(item, input);
        if (entry !== undefined && entry.pending)
            pending.push(entry);
    }
    pending.sort((left, right) => {
        const leftDraft = left.label === PENDING_LABEL && left.at === '' ? 0 : 1;
        const rightDraft = right.label === PENDING_LABEL && right.at === '' ? 0 : 1;
        return leftDraft - rightDraft || (left.at || '').localeCompare(right.at || '');
    });
    const cutoff = now - WINDOW_DAYS * DAY_MS;
    const todayKey = localDay(new Date(now).toISOString(), now);
    const today = [];
    const earlier = [];
    const gather = (entry) => {
        if (entry === undefined)
            return;
        const ms = atMs(entry.at);
        if (!Number.isFinite(ms) || ms < cutoff)
            return;
        if (localDay(entry.at, now) === todayKey)
            today.push(entry);
        else
            earlier.push(entry);
    };
    for (const event of input.events)
        gather(eventEntry(event, input));
    for (const item of input.mind)
        gather(mindEntry(item, input));
    for (const item of input.learn)
        gather(learnEntry(item, input));
    const entries = pending.slice(0, 2);
    const budget = Math.max(0, limit - entries.length);
    const todayQuota = budget === 0 ? 0 : Math.ceil((budget * TODAY_SHARE) / 5);
    const pickedToday = pickPreferringFresh(today, todayQuota, blocked, random);
    const pickedEarlier = pickPreferringFresh(earlier, budget - pickedToday.length, blocked, random);
    entries.push(...pickedToday, ...pickedEarlier);
    if (entries.length < limit) {
        const taken = new Set(entries.map((entry) => entry.id));
        const rest = [...today, ...earlier].filter((entry) => !taken.has(entry.id));
        entries.push(...pickPreferringFresh(rest, limit - entries.length, blocked, random));
    }
    return {
        entries,
        hasPending: entries.some((entry) => entry.pending),
    };
}
