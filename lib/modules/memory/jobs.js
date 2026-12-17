const MINUTE = 60_000;
export function createMemoryJobs(ctx) {
    const port = ctx.ports.get('memory');
    return [
        {
            id: 'memory.consolidate',
            module: 'memory',
            name: '会话整理',
            priority: 40,
            retryMs: MINUTE,
            everyMs: MINUTE,
            ready: () => ctx.ports.get('dialogue').idle(),
            run: async () => { await port.consolidation.sweep(); },
        },
        {
            id: 'memory.liveSession',
            module: 'memory',
            name: '会话清扫',
            priority: 38,
            retryMs: MINUTE,
            everyMs: MINUTE,
            run: () => { port.liveSession.closeDue(); },
        },
        {
            id: 'memory.answer_cards',
            module: 'memory',
            name: '答案卡自检与补全',
            priority: 39,
            everyMs: 5 * MINUTE,
            retryMs: MINUTE,
            ready: () => ctx.ports.get('dialogue').idle(),
            run: async () => {
                const mem = ctx.ports.get('memory');
                await (mem.cardRepair?.tick() ?? Promise.resolve('skipped'));
                await (mem.cardBackfill?.tick() ?? Promise.resolve('skipped'));
            },
        },
        {
            id: 'memory.calibration_backfill',
            module: 'memory',
            name: '校准题历史补全',
            priority: 37,
            everyMs: 10 * MINUTE,
            retryMs: 2 * MINUTE,
            ready: () => ctx.ports.get('dialogue').idle(),
            run: async () => {
                await (ctx.ports.get('memory').calibrationBackfill?.tick() ?? Promise.resolve('skipped'));
            },
        },
    ];
}
