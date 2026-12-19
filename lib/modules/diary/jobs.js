const MINUTE = 60_000;
const RETRY_MS = 10 * MINUTE;
export function createDiaryJobs(ctx) {
    const day = ctx.ports.get('day');
    const diary = ctx.ports.get('diary');
    const dialogue = ctx.ports.get('dialogue');
    return [
        {
            id: 'diary.day',
            module: 'diary',
            name: '本日摘要',
            hard: true,
            priority: 90,
            retryMs: RETRY_MS,
            ready: () => dialogue.idle(),
            when: () => (day.due() === undefined ? undefined : ctx.clock.now()),
            run: async () => {
                const date = day.due();
                if (date !== undefined)
                    await day.write(date);
            },
        },
        {
            id: 'diary.diary',
            module: 'diary',
            name: '每日日记',
            hard: true,
            priority: 80,
            retryMs: RETRY_MS,
            parallel: true,
            ready: () => dialogue.idle(),
            when: () => (diary.due() === undefined ? undefined : ctx.clock.now()),
            run: async () => {
                const date = diary.due();
                if (date !== undefined)
                    await diary.write(date);
            },
        },
        {
            id: 'diary.day_cues',
            module: 'diary',
            name: '日段检索词自愈',
            priority: 60,
            everyMs: 10 * MINUTE,
            retryMs: RETRY_MS,
            ready: () => dialogue.idle(),
            run: async () => (day.cuesTick === undefined ? 'skipped' : await day.cuesTick()),
        },
    ];
}
