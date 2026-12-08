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
            when: () => port.wake.nextRemindAt(),
            run: async () => {
                return (await port.wake.poke()) === 'ran' ? 'done' : 'skipped';
            },
        },
    ];
}
