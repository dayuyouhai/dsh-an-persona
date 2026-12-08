export function disabledDaySummary() {
    return {
        due: () => undefined,
        write: async () => { },
        append: () => { },
        appendBatch: () => { },
    };
}
export function disabledDailyDiary() {
    const status = () => ({ enabled: false, backfillDays: 0, pending: [], recent: [] });
    return {
        due: () => undefined,
        write: async () => { throw new Error('module-disabled: diary'); },
        finalize: async () => { throw new Error('module-disabled: diary'); },
        status,
    };
}
