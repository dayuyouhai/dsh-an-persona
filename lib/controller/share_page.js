const LABELS = {
    todo: '待办',
    event: '事件',
    thought: '念头',
    imagine: '想象',
    learn: '学问',
};
const PENDING_LABEL = '待确认';
function clean(text) {
    return typeof text === 'string' ? text.trim() : '';
}
function todoEntry(item) {
    if (item.kind === 'todo' && item.dueAt !== undefined)
        return undefined;
    const text = clean(item.text);
    if (text === '')
        return undefined;
    const pending = item.kind === 'draft' || item.dueAt === undefined;
    const status = item.kind === 'draft'
        ? (item.askedAt === undefined ? 'draft:unasked' : 'draft:asked')
        : (item.dueAt === undefined ? 'todo:no-due' : 'todo:due');
    return {
        id: `todo:${item.id}`,
        source: 'todo',
        label: pending ? PENDING_LABEL : LABELS.todo,
        text,
        at: item.dueAt ?? item.askedAt ?? '',
        weight: pending ? 5 : 4,
        signature: `todo:${item.id}@${status}:${item.dueAt ?? ''}`,
        pending,
    };
}
function eventEntry(event) {
    const text = clean(event.title);
    if (text === '')
        return undefined;
    return {
        id: `event:${event.id}`,
        source: 'event',
        label: LABELS.event,
        text,
        at: event.at,
        weight: event.weight,
        signature: `event:${event.id}`,
        pending: false,
    };
}
function mindEntry(entry) {
    if (entry.kind !== 'thought' && entry.kind !== 'imagine')
        return undefined;
    if (entry.weight < 4 || entry.spokenAt !== undefined || entry.supersededBy !== undefined || entry.settledAt !== undefined) {
        return undefined;
    }
    const text = clean(entry.text);
    if (text === '')
        return undefined;
    return {
        id: `${entry.kind}:${entry.id}`,
        source: entry.kind,
        label: LABELS[entry.kind],
        text,
        at: entry.lastAt,
        weight: entry.weight,
        signature: `${entry.kind}:${entry.id}`,
        pending: false,
    };
}
function learnEntry(entry) {
    if (entry.supersededBy !== undefined || entry.droppedAt !== undefined)
        return undefined;
    const digest = entry.kind === 'digest';
    if (!digest && clean(entry.insight) === '')
        return undefined;
    const text = clean(entry.title) || clean(entry.content);
    if (text === '')
        return undefined;
    return {
        id: `learn:${entry.id}`,
        source: 'learn',
        label: LABELS.learn,
        text,
        at: entry.at,
        weight: digest ? 5 : 4,
        signature: `learn:${entry.id}`,
        pending: false,
    };
}
function byWeightThenTime(left, right) {
    if (right.weight !== left.weight)
        return right.weight - left.weight;
    return (right.at || '').localeCompare(left.at || '');
}
export function buildSharePage(input, cooling) {
    const now = input.now;
    const limit = Math.max(1, Math.min(5, Math.round(input.limit ?? 3)));
    const cooled = (entry) => cooling?.(entry.id, entry.pending, now) === true;
    const pending = [];
    for (const item of input.todos) {
        const entry = todoEntry(item);
        if (entry !== undefined && entry.pending && !cooled(entry))
            pending.push(entry);
    }
    pending.sort((left, right) => {
        const leftDraft = left.signature.includes('@draft:') ? 0 : 1;
        const rightDraft = right.signature.includes('@draft:') ? 0 : 1;
        if (leftDraft !== rightDraft)
            return leftDraft - rightDraft;
        const leftAsked = left.signature.includes(':asked:') ? 1 : 0;
        const rightAsked = right.signature.includes(':asked:') ? 1 : 0;
        return leftAsked - rightAsked || byWeightThenTime(left, right);
    });
    const events = [];
    for (const event of input.events) {
        const strong = event.weight >= 4 || (event.weight === 3 && (clean(event.stance) !== '' || event.repeatOf !== undefined));
        if (!strong)
            continue;
        const entry = eventEntry(event);
        if (entry !== undefined && !cooled(entry))
            events.push(entry);
    }
    events.sort(byWeightThenTime);
    const thoughts = [];
    for (const item of input.mind) {
        const entry = mindEntry(item);
        if (entry !== undefined && !cooled(entry))
            thoughts.push(entry);
    }
    thoughts.sort(byWeightThenTime);
    const learned = [];
    for (const item of input.learn) {
        const entry = learnEntry(item);
        if (entry !== undefined && !cooled(entry))
            learned.push(entry);
    }
    learned.sort(byWeightThenTime);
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
    take(events, 2);
    take(thoughts, 2);
    take(learned, 1);
    return {
        entries,
        signature: entries.map((entry) => entry.signature).join('|'),
        hasPending: entries.some((entry) => entry.pending),
    };
}
