const MINUTE = 60_000;
export function createKnowledgeJobs(ctx) {
    const port = ctx.ports.get('knowledge');
    return [
        {
            id: 'knowledge.learn',
            module: 'knowledge',
            name: '自主学习',
            priority: 30,
            retryMs: 5 * MINUTE,
            parallel: true,
            when: () => port.autoLearn?.dueAt(),
            run: async () => { await port.autoLearn?.check(); },
        },
        {
            id: 'knowledge.merge',
            module: 'knowledge',
            name: '学问合并',
            priority: 28,
            retryMs: 30 * MINUTE,
            when: () => port.learnMerge?.dueAt(),
            run: async () => (await port.learnMerge?.run()) === 'ran' ? 'done' : 'skipped',
        },
    ];
}
