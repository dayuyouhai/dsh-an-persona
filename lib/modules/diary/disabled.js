export function disabledDaySummary() {
    const emptyStatus = () => ({ pendingCoverage: 0, pendingAsks: 0, pendingDayAsks: 0, pendingFactAsks: 0, running: false, done: 0, total: 0 });
    return {
        due: () => undefined,
        write: async () => { },
        append: () => { },
        appendBatch: () => { },
        cuesStatus: emptyStatus,
        cuesTick: async () => 'skipped',
        cuesRun: () => emptyStatus(),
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
