import { LEARN_TOPIC_POLICY, isRetiredStopReason, } from '../../core/learn_topic.js';
import { addTopic, loadTopicBoard, parkTopic, saveTopicBoard, topicFromKeyword, } from './learn_topics.js';
import { reviveTopic } from './learn_topic_revive.js';
export const KEYWORD_DOMAIN = '固定关键词';
const QUESTION_HEAD = '」里还有哪一步没有弄明白';
export function normalizeKeyword(raw) {
    return typeof raw === 'string' ? raw.replace(/\s+/gu, ' ').trim().slice(0, 40) : '';
}
export function keywordOfTopic(topic) {
    if (topic.domain !== KEYWORD_DOMAIN || !topic.question.startsWith('「'))
        return undefined;
    const end = topic.question.indexOf(QUESTION_HEAD, 1);
    return end > 1 ? topic.question.slice(1, end) : undefined;
}
export function findKeywordTopic(board, word) {
    const target = normalizeKeyword(word);
    if (target === '')
        return undefined;
    return board.topics.find((topic) => keywordOfTopic(topic) === target);
}
export function keywordTopicTag(topic) {
    return {
        topicId: topic.id,
        topicLabel: topic.label,
        seriesId: topic.seriesId,
        seriesLabel: topic.seriesLabel,
        domain: topic.domain,
        tags: [...topic.tags],
        openQuestions: [...topic.openQuestions],
    };
}
function activeCount(board) {
    return board.topics.filter((topic) => topic.status === 'active').length;
}
function oldestActive(board, allowKeyword) {
    const at = (topic) => {
        const parsed = Date.parse(topic.lastAt ?? topic.createdAt);
        return Number.isFinite(parsed) ? parsed : 0;
    };
    return board.topics
        .filter((topic) => topic.status === 'active' && (allowKeyword || keywordOfTopic(topic) === undefined))
        .sort((left, right) => at(left) - at(right) || left.id.localeCompare(right.id))[0];
}
function freeSlot(board, now, allowKeywordVictim) {
    if (activeCount(board) < LEARN_TOPIC_POLICY.maxActive)
        return true;
    const victim = oldestActive(board, false) ?? (allowKeywordVictim ? oldestActive(board, true) : undefined);
    if (victim === undefined)
        return false;
    parkTopic(board, victim.id, 'quota', now);
    return true;
}
export function seedKeywordTopics(board, keywords, now) {
    const created = [];
    const waiting = [];
    for (let index = 0; index < keywords.length; index += 1) {
        const word = normalizeKeyword(keywords[index]);
        if (word === '' || findKeywordTopic(board, word) !== undefined)
            continue;
        const at = now - (keywords.length - index);
        const draft = topicFromKeyword(word, at);
        if (draft === undefined)
            continue;
        const label = draft.label.replace(/\s+/gu, ' ').trim().slice(0, 40);
        const question = draft.question.replace(/\s+/gu, ' ').trim().slice(0, 120);
        if (board.topics.some((topic) => topic.status !== 'closed' && (topic.label === label || topic.question === question))) {
            continue;
        }
        if (!freeSlot(board, at, false)) {
            waiting.push(word);
            continue;
        }
        const topic = addTopic(board, draft, at);
        if (topic === undefined) {
            waiting.push(word);
            continue;
        }
        created.push(topic);
    }
    return { created, waiting };
}
function seedResult(topic, created) {
    const retired = topic.status === 'closed' && isRetiredStopReason(topic.stopReason);
    return { label: topic.label, tag: keywordTopicTag(topic), created, status: topic.status, retired };
}
export function ensureKeywordTopic(ledger, rawWord, now) {
    const word = normalizeKeyword(rawWord);
    if (word === '')
        return undefined;
    const board = loadTopicBoard(ledger);
    const existing = findKeywordTopic(board, word);
    if (existing !== undefined) {
        if (existing.status === 'active' || (existing.status === 'closed' && isRetiredStopReason(existing.stopReason))) {
            return seedResult(existing, false);
        }
        if (!freeSlot(board, now, true))
            return seedResult(existing, false);
        reviveTopic(existing, now);
        saveTopicBoard(ledger, board);
        return seedResult(existing, false);
    }
    if (!freeSlot(board, now, true))
        return undefined;
    const draft = topicFromKeyword(word, now);
    const topic = draft === undefined ? undefined : addTopic(board, draft, now);
    if (topic === undefined)
        return undefined;
    saveTopicBoard(ledger, board);
    return seedResult(topic, true);
}
