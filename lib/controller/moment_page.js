const LABELS = {
    todo: '待办',
    event: '事件',
    thought: '念头',
    imagine: '想象',
    learn: '学问',
};
const PENDING_LABEL = '待确认';
const DAY_MS = 24 * 60 * 60 * 1000;
function clean(text) {
    return typeof text === 'string' ? text.trim() : '';
}
function atMs(at) {
    const ms = Date.parse(at);
    return Number.isFinite(ms) ? ms : Number.NaN;
}
function saidOf(input, id) {
    const at = input.saidAt?.(id);
    return at === undefined || at === '' ? undefined : at;
}
function todoEntry(item, input) {
    if (item.kind === 'todo' && item.dueAt !== undefined)
        return undefined;
    const text = clean(item.text);
    if (text === '')
        return undefined;
    const pending = item.kind === 'draft' || item.dueAt === undefined;
    const id = `todo:${item.id}`;
    const saidAt = saidOf(input, id);
    return {
        id,
        source: 'todo',
        label: pending ? PENDING_LABEL : LABELS.todo,
        text,
        at: item.dueAt ?? item.askedAt ?? '',
        weight: pending ? 5 : 4,
        pending,
        ...(saidAt === undefined ? {} : { saidAt }),
    };
}
function eventEntry(event, input) {
    const text = clean(event.title);
    if (text === '')
        return undefined;
    const id = `event:${event.id}`;
    const saidAt = saidOf(input, id);
    return {
        id,
        source: 'event',
        label: LABELS.event,
        text,
        at: event.at,
        weight: event.weight,
        pending: false,
        ...(saidAt === undefined ? {} : { saidAt }),
    };
}
function mindEntry(entry, input) {
    if (entry.kind !== 'thought' && entry.kind !== 'imagine')
        return undefined;
    if (entry.supersededBy !== undefined || entry.settledAt !== undefined)
        return undefined;
    const text = clean(entry.text);
    if (text === '')
        return undefined;
    const id = `${entry.kind}:${entry.id}`;
    const saidAt = saidOf(input, id);
    return {
        id,
        source: entry.kind,
        label: LABELS[entry.kind],
        text,
        at: entry.lastAt,
        weight: entry.weight,
        pending: false,
        ...(saidAt === undefined ? {} : { saidAt }),
    };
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
    const id = `learn:${entry.id}`;
    const saidAt = saidOf(input, id);
    return {
        id,
        source: 'learn',
        label: LABELS.learn,
        text,
        at: entry.at,
        weight: digest ? 5 : 4,
        pending: false,
        ...(saidAt === undefined ? {} : { saidAt }),
    };
}
function byWeightThenTime(left, right) {
    if (right.weight !== left.weight)
        return right.weight - left.weight;
    return (right.at || '').localeCompare(left.at || '');
}
export function buildMomentPage(input) {
    const now = input.now;
    const limit = Math.max(1, Math.min(5, Math.round(input.limit ?? 5)));
    const cutoff = now - DAY_MS;
    const pending = [];
    for (const item of input.todos) {
        const entry = todoEntry(item, input);
        if (entry !== undefined && entry.pending)
            pending.push(entry);
    }
    pending.sort((left, right) => {
        const leftDraft = left.label === PENDING_LABEL && left.at === '' ? 0 : 1;
        const rightDraft = right.label === PENDING_LABEL && right.at === '' ? 0 : 1;
        return leftDraft - rightDraft || byWeightThenTime(left, right);
    });
    const fresh = [];
    for (const event of input.events) {
        const entry = eventEntry(event, input);
        if (entry === undefined || entry.weight < 3)
            continue;
        const at = atMs(entry.at);
        if (Number.isFinite(at) && at >= cutoff)
            fresh.push(entry);
    }
    for (const item of input.mind) {
        const entry = mindEntry(item, input);
        if (entry === undefined || entry.weight < 3)
            continue;
        const at = atMs(entry.at);
        if (Number.isFinite(at) && at >= cutoff)
            fresh.push(entry);
    }
    for (const item of input.learn) {
        const entry = learnEntry(item, input);
        if (entry === undefined || entry.weight < 4)
            continue;
        const at = atMs(entry.at);
        if (Number.isFinite(at) && at >= cutoff)
            fresh.push(entry);
    }
    fresh.sort(byWeightThenTime);
    const history = [];
    for (const event of input.events) {
        const entry = eventEntry(event, input);
        if (entry === undefined || entry.weight < 4)
            continue;
        const at = atMs(entry.at);
        if (Number.isFinite(at) && at < cutoff)
            history.push(entry);
    }
    for (const item of input.mind) {
        const entry = mindEntry(item, input);
        if (entry === undefined || entry.weight < 4)
            continue;
        const at = atMs(entry.at);
        if (Number.isFinite(at) && at < cutoff)
            history.push(entry);
    }
    for (const item of input.learn) {
        const entry = learnEntry(item, input);
        if (entry === undefined || entry.weight < 4)
            continue;
        const at = atMs(entry.at);
        if (Number.isFinite(at) && at < cutoff)
            history.push(entry);
    }
    history.sort(byWeightThenTime);
    const entries = [];
    const take = (from, max) => {
        for (const entry of from) {
            if (entries.length >= limit || max <= 0)
                return;
            entries.push(entry);
            max -= 1;
        }
    };
    take(pending, 2);
    take(fresh, 3);
    take(history, 2);
    return {
        entries,
        hasPending: entries.some((entry) => entry.pending),
    };
}
