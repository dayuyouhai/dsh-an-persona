const MINUTE = 60_000;
export function createAuditJobs(ctx) {
    const audit = ctx.ports.get('audit');
    return [
        {
            id: 'audit.factcheck',
            module: 'audit',
            name: '事实闸复核',
            priority: 35,
            retryMs: MINUTE,
            everyMs: MINUTE,
            run: async () => { await audit.run(); },
        },
    ];
}
