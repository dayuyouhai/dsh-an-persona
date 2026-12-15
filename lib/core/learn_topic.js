export const LEARN_TOPIC_POLICY = {
    minActive: 2,
    maxActive: 3,
    topicDepth: 10,
    seriesDepth: 24,
    maxStalled: 2,
    maxSourceMisses: 3,
    sourceQueryHistory: 5,
    digestEvery: 8,
    quotaWindowMs: 24 * 60 * 60 * 1000,
    quotaMinRuns: 2,
    quotaShare: 0.6,
    maxTopics: 60,
    maxRecent: 50,
    digestContentMax: 2400,
    digestSideMax: 600,
    digestCompressMinSource: 1200,
    digestCompressRatio: 0.9,
    reviveBaseMs: {
        unsearchable: 6 * 60 * 60 * 1000,
        saturated: 24 * 60 * 60 * 1000,
        depth: 24 * 60 * 60 * 1000,
        series: 24 * 60 * 60 * 1000,
        stalled: 24 * 60 * 60 * 1000,
        done: 7 * 24 * 60 * 60 * 1000,
        migrated: 7 * 24 * 60 * 60 * 1000,
        quota: 24 * 60 * 60 * 1000,
        source: 0,
    },
    reviveMaxMs: 7 * 24 * 60 * 60 * 1000,
    digestRetryBaseMs: 60 * 60 * 1000,
    digestRetryMaxMs: 24 * 60 * 60 * 1000,
};
export function reviveDelayMs(reason, revives) {
    const base = LEARN_TOPIC_POLICY.reviveBaseMs[reason] ?? LEARN_TOPIC_POLICY.reviveBaseMs.done;
    if (base <= 0)
        return 0;
    return Math.min(LEARN_TOPIC_POLICY.reviveMaxMs, base * 2 ** Math.max(0, revives));
}
export function emptyTopicBoard() {
    return { version: 1, topics: [], series: [], recent: [] };
}
export function topicView(topic) {
    return {
        id: topic.id,
        label: topic.label,
        question: topic.question,
        seriesId: topic.seriesId,
        seriesLabel: topic.seriesLabel,
        domain: topic.domain,
        tags: topic.tags,
        status: topic.status,
        depth: topic.depth,
        depthBudget: topic.depthBudget,
        openQuestions: topic.openQuestions,
        stalled: topic.stalled,
        sourceMisses: topic.sourceMisses,
        usedQueries: [...topic.usedQueries],
        ...(topic.stopReason === undefined ? {} : { stopReason: topic.stopReason }),
        ...(topic.retryAt === undefined ? {} : { retryAt: topic.retryAt }),
        revives: topic.revives,
        ...(topic.digestError === undefined ? {} : { digestError: topic.digestError }),
        ...(topic.digestRetryAt === undefined ? {} : { digestRetryAt: topic.digestRetryAt }),
    };
}
export function seriesView(board, series) {
    const topics = board.topics.filter((topic) => topic.seriesId === series.id);
    const depth = topics.reduce((sum, topic) => sum + topic.depth, 0);
    const open = topics.some((topic) => topic.status !== 'closed');
    return {
        id: series.id,
        label: series.label,
        domain: series.domain,
        depth,
        budget: LEARN_TOPIC_POLICY.seriesDepth + (series.depthBonus ?? 0),
        status: open ? 'active' : 'closed',
    };
}
