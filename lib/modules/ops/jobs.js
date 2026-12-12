const MINUTE = 60_000;
const DRAIN_BUDGET_MS = 90_000;
export function createOpsJobs(ctx) {
    const port = ctx.ports.get('ops');
    const dialogue = ctx.ports.get('dialogue');
    return [
        {
            id: 'ops.maintenance',
            module: 'ops',
            name: '库维护',
            priority: 20,
            retryMs: 30 * MINUTE,
            ready: () => dialogue.idle(),
            when: () => (port.maintenance.due() ? ctx.clock.now() : undefined),
            run: () => {
                port.maintenance.run();
                port.maintenance.compact?.();
            },
        },
        {
            id: 'ops.vectorDrain',
            module: 'ops',
            name: '向量补建',
            priority: 15,
            retryMs: 2 * MINUTE,
            ready: () => dialogue.idle(),
            when: () => {
                const vectors = port.vectors;
                return vectors !== undefined && vectors.pending() > 0 ? ctx.clock.now() : undefined;
            },
            run: async (signal) => {
                const vectors = port.vectors;
                if (vectors === undefined)
                    return 'done';
                const started = ctx.clock.now();
                let pending = vectors.pending();
                while (pending > 0) {
                    if (signal.aborted || ctx.clock.now() - started >= DRAIN_BUDGET_MS)
                        return 'skipped';
                    const result = await vectors.drain(200);
                    if (result === undefined)
                        return 'skipped';
                    if (result.pending === 0)
                        return 'done';
                    if (result.error !== undefined)
                        throw new Error(`chunk 队列排空失败：${result.error}`);
                    if (result.processed === 0)
                        throw new Error(`chunk 队列还有 ${result.pending} 条，但一条也没处理掉`);
                    pending = result.pending;
                }
                return 'done';
            },
        },
        {
            id: 'ops.backup',
            module: 'ops',
            name: '自动备份',
            priority: 10,
            retryMs: 30 * MINUTE,
            when: () => port.backup.dueAt(),
            run: () => port.backup.run(),
        },
    ];
}
