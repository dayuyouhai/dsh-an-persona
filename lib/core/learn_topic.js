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
};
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
        budget: LEARN_TOPIC_POLICY.seriesDepth,
        status: open ? 'active' : 'closed',
    };
}
