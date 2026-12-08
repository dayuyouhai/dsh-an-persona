const MINUTE = 60_000;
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
