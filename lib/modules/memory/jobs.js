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
    ];
}
