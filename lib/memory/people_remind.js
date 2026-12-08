export const REMIND_POLICY_DEFAULTS = {
    gapMs: 10 * 60_000,
    maxTimes: 3,
};
export function isDueReminder(item, now = Date.now(), policy = REMIND_POLICY_DEFAULTS) {
    if (item.kind !== 'pending' || item.closed === true)
        return false;
    if (item.dueAt === undefined || item.dueAt === '')
        return false;
    const at = Date.parse(item.dueAt);
    if (Number.isNaN(at) || at > now)
        return false;
    if ((item.remindCount ?? 0) >= policy.maxTimes)
        return false;
    const last = item.lastRemindAt === undefined || item.lastRemindAt === ''
        ? Number.NaN
        : Date.parse(item.lastRemindAt);
    if (Number.isFinite(last) && now - last < policy.gapMs)
        return false;
    return true;
}
export function markReminded(list, ids, now = Date.now(), policy = REMIND_POLICY_DEFAULTS) {
    const targets = new Set(ids.filter((id) => id !== ''));
    if (targets.size === 0)
        return list;
    let hit = false;
    const stamp = new Date(now).toISOString();
    const next = list.map((item) => {
        if (!targets.has(item.id) || item.dueAt === undefined)
            return item;
        const count = (item.remindCount ?? 0) + 1;
        hit = true;
        return {
            ...item,
            remindCount: count,
            lastRemindAt: stamp,
            ...(count >= policy.maxTimes ? { remindedAt: item.dueAt } : {}),
        };
    });
    return hit ? next : list;
}
export function settleReminded(list, now = Date.now(), policy = REMIND_POLICY_DEFAULTS) {
    const iso = new Date(now).toISOString();
    let hit = false;
    const next = list.map((item) => {
        if (item.kind !== 'pending' || item.closed === true)
            return item;
        if ((item.remindCount ?? 0) === 0) {
            const at = item.dueAt === undefined || item.dueAt === '' ? Number.NaN : Date.parse(item.dueAt);
            if (!Number.isFinite(at) || at > now)
                return item;
        }
        hit = true;
        return {
            ...item,
            closed: true,
            lastAt: iso,
            remindCount: policy.maxTimes,
            lastRemindAt: iso,
            ...(item.dueAt === undefined ? {} : { remindedAt: item.dueAt }),
        };
    });
    return hit ? next : list;
}
export function dueReminders(list, now = Date.now(), policy = REMIND_POLICY_DEFAULTS) {
    return list
        .filter((item) => isDueReminder(item, now, policy))
        .sort((left, right) => Date.parse(left.dueAt ?? '') - Date.parse(right.dueAt ?? ''));
}
export function setDue(list, entries) {
    if (entries.length === 0)
        return list;
    const targets = new Map();
    for (const entry of entries) {
        const at = Date.parse(entry.at);
        if (entry.id === '' || !Number.isFinite(at))
            continue;
        targets.set(entry.id, new Date(at).toISOString());
    }
    if (targets.size === 0)
        return list;
    let hit = false;
    const next = list.map((item) => {
        const at = targets.get(item.id);
        if (at === undefined || item.closed === true)
            return item;
        if (item.dueAt === at)
            return item;
        hit = true;
        return { ...item, dueAt: at, remindedAt: undefined, remindCount: undefined, lastRemindAt: undefined };
    });
    return hit ? next : list;
}
export function nextDueReminder(list, now = Date.now(), policy = REMIND_POLICY_DEFAULTS) {
    let best;
    for (const item of list) {
        if (item.kind !== 'pending' || item.closed === true)
            continue;
        if (item.dueAt === undefined || item.dueAt === '')
            continue;
        if ((item.remindCount ?? 0) >= policy.maxTimes)
            continue;
        const due = Date.parse(item.dueAt);
        if (Number.isNaN(due))
            continue;
        const last = item.lastRemindAt === undefined || item.lastRemindAt === ''
            ? Number.NaN
            : Date.parse(item.lastRemindAt);
        const fireAt = Number.isFinite(last) ? Math.max(due, last + policy.gapMs) : due;
        if (best !== undefined && fireAt >= best.fireAt)
            continue;
        best = { item, fireAt };
    }
    return best;
}
