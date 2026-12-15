import { LEARN_TOPIC_POLICY, reviveDelayMs, } from '../../core/learn_topic.js';
const iso = (ms) => new Date(ms).toISOString();
function text(value, max) {
    return typeof value === 'string'
        ? value.replace(/\s+/gu, ' ').trim().slice(0, max)
        : '';
}
function seriesOf(board, seriesId) {
    return board.series.find((series) => series.id === seriesId);
}
export function seriesBudget(board, seriesId) {
    return LEARN_TOPIC_POLICY.seriesDepth + (seriesOf(board, seriesId)?.depthBonus ?? 0);
}
export function closeTopic(topic, reason, now) {
    const at = iso(now);
    topic.status = 'closed';
    topic.stopReason = reason;
    delete topic.heldAt;
    topic.retryAt = iso(now + reviveDelayMs(reason, topic.revives));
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
    topic.retryAt = iso(now + (reason === 'quota' ? LEARN_TOPIC_POLICY.quotaWindowMs : 0));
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
function dueAtOf(topic) {
    const at = Date.parse(topic.retryAt ?? topic.heldAt ?? topic.updatedAt);
    return Number.isFinite(at) ? at : 0;
}
function lastAtOf(topic) {
    const at = Date.parse(topic.lastAt ?? topic.createdAt);
    return Number.isFinite(at) ? at : 0;
}
function reviveReady(topic, now, opts) {
    if (topic.status !== 'parked' && topic.status !== 'closed')
        return false;
    const reason = topic.stopReason;
    if (reason === 'source')
        return opts.source;
    if (reason === 'quota' && !opts.quota)
        return false;
    return dateDue(dueAtOf(topic), now);
}
function dateDue(at, now) {
    return at <= 0 || now >= at;
}
function evictOldestActive(board, now) {
    const active = board.topics
        .filter((topic) => topic.status === 'active')
        .sort((left, right) => lastAtOf(left) - lastAtOf(right) || left.id.localeCompare(right.id));
    const victim = active[0];
    if (victim === undefined)
        return;
    parkTopic(board, victim.id, 'quota', now);
}
function reviveTopic(board, topic, now) {
    const reason = topic.stopReason;
    if (reason === 'depth')
        topic.depthBudget += LEARN_TOPIC_POLICY.topicDepth;
    if (reason === 'series') {
        const series = seriesOf(board, topic.seriesId);
        if (series !== undefined)
            series.depthBonus = (series.depthBonus ?? 0) + LEARN_TOPIC_POLICY.topicDepth;
    }
    if ((reason === 'unsearchable' || reason === 'saturated') && topic.openQuestions.length > 1) {
        topic.openQuestions = [...topic.openQuestions.slice(1), topic.openQuestions[0]];
    }
    topic.status = 'active';
    topic.revives += 1;
    topic.stalled = 0;
    topic.sourceMisses = 0;
    topic.usedQueries = [];
    delete topic.stopReason;
    delete topic.heldAt;
    delete topic.retryAt;
    topic.updatedAt = iso(now);
}
export function reviveParked(board, now, opts) {
    const candidates = board.topics
        .filter((topic) => reviveReady(topic, now, opts))
        .sort((left, right) => dueAtOf(left) - dueAtOf(right) || lastAtOf(left) - lastAtOf(right) || left.id.localeCompare(right.id));
    let revived = 0;
    for (const topic of candidates) {
        const activeCount = board.topics.filter((item) => item.status === 'active').length;
        if (activeCount >= LEARN_TOPIC_POLICY.maxActive)
            evictOldestActive(board, now);
        reviveTopic(board, topic, now);
        revived += 1;
    }
    return revived;
}
