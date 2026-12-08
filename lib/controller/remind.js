export function nextRemindAt(nextDueAt, now) {
    if (nextDueAt === undefined)
        return undefined;
    return Math.max(nextDueAt, now);
}
