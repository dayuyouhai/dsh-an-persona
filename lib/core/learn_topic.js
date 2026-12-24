export const RETIRED_STOP_REASONS = ['depth', 'series', 'done', 'migrated'];
export function isRetiredStopReason(reason) {
    return reason !== undefined && RETIRED_STOP_REASONS.includes(reason);
}
export const LEARN_TOPIC_POLICY = {
    minActive: 2,
    maxActive: 3,
    topicDepth: 30,
    seriesDepth: 90,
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
        unsearchable: 30 * 60 * 1000,
        saturated: 2 * 60 * 60 * 1000,
        stalled: 2 * 60 * 60 * 1000,
        quota: 0,
        source: 0,
    },
    digestRetryBaseMs: 60 * 60 * 1000,
    digestRetryMaxMs: 24 * 60 * 60 * 1000,
};
export function reviveDelayMs(reason) {
    if (isRetiredStopReason(reason))
        return Number.POSITIVE_INFINITY;
    return LEARN_TOPIC_POLICY.reviveBaseMs[reason];
}
export function reviveAtMs(topic) {
    const reason = topic.stopReason ?? 'done';
    const delay = reviveDelayMs(reason);
    if (!Number.isFinite(delay))
        return Number.POSITIVE_INFINITY;
    const stopped = Date.parse(topic.stoppedAt ?? topic.updatedAt ?? '');
    return (Number.isFinite(stopped) ? stopped : 0) + delay;
}
function lastAtOf(topic) {
    const at = Date.parse(topic.lastAt ?? topic.createdAt);
    return Number.isFinite(at) ? at : 0;
}
export function consecutiveRuns(board, key, value) {
    let count = 0;
    for (let i = board.recent.length - 1; i >= 0; i -= 1) {
        if (board.recent[i][key] !== value)
            break;
        count += 1;
    }
    return count;
}
export function pickEligible(board) {
    return board.topics
        .filter((topic) => topic.status === 'active')
        .filter((topic) => topic.depth < topic.depthBudget && topic.stalled < LEARN_TOPIC_POLICY.maxStalled)
        .filter((topic) => consecutiveRuns(board, 'topicId', topic.id) < 2)
        .filter((topic) => consecutiveRuns(board, 'seriesId', topic.seriesId) < 4)
        .sort((left, right) => lastAtOf(left) - lastAtOf(right) || left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id));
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
        ...(topic.status === 'active' || !Number.isFinite(reviveAtMs(topic))
            ? {}
            : { retryAt: new Date(reviveAtMs(topic)).toISOString() }),
        revives: topic.revives,
        ...(topic.digestError === undefined ? {} : { digestError: topic.digestError }),
        ...(topic.digestRetryAt === undefined ? {} : { digestRetryAt: topic.digestRetryAt }),
        ...(topic.threadHeadId === undefined ? {} : { threadHeadId: topic.threadHeadId }),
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
