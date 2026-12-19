const MINUTE = 60_000;
export function createInitiativeJobs(ctx) {
    const port = ctx.ports.get('initiative');
    return [
        {
            id: 'initiative.remind',
            module: 'initiative',
            name: '到点提醒',
            hard: true,
            priority: 100,
            retryMs: 5 * MINUTE,
            timeoutMs: 30 * MINUTE,
            parallel: true,
            when: () => port.wake.nextRemindAt(),
            run: async (signal) => {
                return (await port.wake.poke(signal)) === 'ran' ? 'done' : 'skipped';
            },
        },
    ];
}
