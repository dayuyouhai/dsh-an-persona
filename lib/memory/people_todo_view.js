import { isOpenPending } from './people_belief.js';
const TODO_VIEW_LIMIT = 20;
const TODO_CLOSED_LIMIT = 5;
export function todoViews(list, now = Date.now()) {
    const rank = (state) => (state === 'open' ? 0 : state === 'expired' ? 1 : 2);
    const views = list
        .filter((item) => item.kind === 'pending')
        .map((item) => {
        const base = {
            id: item.id,
            text: item.text,
            why: item.why,
            weight: item.weight,
            lastAt: item.lastAt,
            ...(item.dueAt === undefined ? {} : { dueAt: item.dueAt }),
            ...(item.remindedAt === undefined ? {} : { remindedAt: item.remindedAt }),
            ...(item.remindCount === undefined ? {} : { remindCount: item.remindCount }),
            ...(item.lastRemindAt === undefined ? {} : { lastRemindAt: item.lastRemindAt }),
        };
        if (item.closed === true)
            return { ...base, state: 'closed' };
        if (item.dueAt !== undefined)
            return { ...base, state: 'open' };
        return { ...base, state: isOpenPending(item, now) ? 'open' : 'expired' };
    });
    const sorted = views.sort((left, right) => rank(left.state) - rank(right.state) || Date.parse(right.lastAt) - Date.parse(left.lastAt));
    const alive = sorted.filter((view) => view.state !== 'closed');
    const closed = sorted.filter((view) => view.state === 'closed');
    return [...alive.slice(0, TODO_VIEW_LIMIT), ...closed.slice(0, TODO_CLOSED_LIMIT)];
}
export function draftViews(drafts, impressions = []) {
    const confirmedDues = new Set(impressions
        .filter((item) => item.kind === 'pending' && item.dueAt !== undefined && item.dueAt !== '')
        .map((item) => item.dueAt));
    return drafts
        .filter((draft) => draft.dueAt === undefined || draft.dueAt === '' || !confirmedDues.has(draft.dueAt))
        .sort((left, right) => right.at.localeCompare(left.at))
        .map((draft) => ({
        id: draft.id,
        text: draft.text,
        at: draft.at,
        ...(draft.dueAt === undefined ? {} : { dueAt: draft.dueAt }),
        ...(draft.askedAt === undefined ? {} : { askedAt: draft.askedAt }),
        ...(draft.quote === undefined ? {} : { quote: draft.quote }),
        ...(draft.action === undefined ? {} : { action: draft.action }),
        ...(draft.done === undefined ? {} : { done: draft.done }),
    }));
}
