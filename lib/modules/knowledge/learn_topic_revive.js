import { LEARN_TOPIC_POLICY, isRetiredStopReason, pickEligible, reviveAtMs, } from '../../core/learn_topic.js';
const iso = (ms) => new Date(ms).toISOString();
function text(value, max) {
    return typeof value === 'string'
        ? value.replace(/\s+/gu, ' ').trim().slice(0, max)
        : '';
}
export function seriesBudget(_board, _seriesId) {
    return LEARN_TOPIC_POLICY.seriesDepth;
}
export function closeTopic(topic, reason, now) {
    const at = iso(now);
    topic.status = 'closed';
    topic.stopReason = reason;
    topic.stoppedAt = at;
    delete topic.heldAt;
    delete topic.retryAt;
    topic.updatedAt = at;
}
export function parkTopic(board, topicId, reason, now) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined)
        return undefined;
    const parked = reason === 'quota' || reason === 'source';
    if (!parked) {
        closeTopic(topic, reason, now);
        return topic;
    }
    const at = iso(now);
    topic.status = 'parked';
    topic.stopReason = reason;
    topic.heldAt = at;
    topic.stoppedAt = at;
    delete topic.retryAt;
    topic.updatedAt = at;
    return topic;
}
export function noteSourceMiss(board, topicId, query, now) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined)
        return undefined;
    const word = text(query, 40);
    const repeated = word !== '' && topic.usedQueries.includes(word);
    if (word !== '' && !repeated) {
        topic.usedQueries = [...topic.usedQueries, word].slice(-LEARN_TOPIC_POLICY.sourceQueryHistory);
    }
    if (repeated) {
        topic.updatedAt = iso(now);
        return { topic, midDigest: false };
    }
    topic.sourceMisses += 1;
    topic.updatedAt = iso(now);
    if (topic.sourceMisses < LEARN_TOPIC_POLICY.maxSourceMisses) {
        return { topic, midDigest: false };
    }
    closeTopic(topic, 'unsearchable', now);
    return { topic, close: 'unsearchable', midDigest: false };
}
export function resetSourceMisses(board, topicId) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined)
        return;
    topic.sourceMisses = 0;
    topic.usedQueries = [];
}
function lastAtOf(topic) {
    const at = Date.parse(topic.lastAt ?? topic.createdAt);
    return Number.isFinite(at) ? at : 0;
}
function stoppedMsOf(topic) {
    const at = Date.parse(topic.stoppedAt ?? topic.updatedAt ?? topic.heldAt ?? '');
    return Number.isFinite(at) ? at : 0;
}
function reviveReady(topic, now, opts) {
    if (topic.status !== 'parked' && topic.status !== 'closed')
        return false;
    const reason = topic.stopReason;
    if (reason === undefined)
        return false;
    if (isRetiredStopReason(reason))
        return false;
    if (reason === 'source')
        return opts.source;
    if (reason === 'quota' && !opts.quota)
        return false;
    return now >= reviveAtMs(topic);
}
export function reviveTopic(topic, now) {
    const reason = topic.stopReason;
    if ((reason === 'unsearchable' || reason === 'saturated' || reason === 'stalled') && topic.openQuestions.length > 1) {
        topic.openQuestions = [...topic.openQuestions.slice(1), topic.openQuestions[0]];
    }
    topic.status = 'active';
    topic.revives += 1;
    topic.stalled = 0;
    topic.sourceMisses = 0;
    topic.usedQueries = [];
    delete topic.stopReason;
    delete topic.heldAt;
    delete topic.stoppedAt;
    delete topic.retryAt;
    topic.updatedAt = iso(now);
}
export function reviveParked(board, now, opts) {
    const byStopped = (left, right) => stoppedMsOf(left) - stoppedMsOf(right) || lastAtOf(left) - lastAtOf(right) || left.id.localeCompare(right.id);
    let revived = 0;
    const fill = (topic) => {
        const activeCount = board.topics.filter((item) => item.status === 'active').length;
        if (activeCount >= LEARN_TOPIC_POLICY.maxActive)
            return false;
        reviveTopic(topic, now);
        revived += 1;
        return true;
    };
    const parked = board.topics
        .filter((topic) => topic.status === 'parked' && reviveReady(topic, now, opts))
        .sort(byStopped);
    for (const topic of parked) {
        if (!fill(topic))
            break;
    }
    const cooling = board.topics
        .filter((topic) => topic.status === 'closed' && reviveReady(topic, now, opts))
        .sort(byStopped);
    for (const topic of cooling) {
        if (pickEligible(board).length === 0)
            break;
        if (!fill(topic))
            break;
    }
    return revived;
}
