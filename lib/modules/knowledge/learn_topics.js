import { randomUUID } from 'node:crypto';
import { LEARN_TOPIC_POLICY, emptyTopicBoard, pickEligible, seriesView, topicView, } from '../../core/learn_topic.js';
import { LEDGER_KEYS } from '../../memory/db/ledger.js';
import { closeTopic, seriesBudget } from './learn_topic_revive.js';
export { noteSourceMiss, parkTopic, resetSourceMisses, reviveParked, seriesBudget } from './learn_topic_revive.js';
const iso = (ms) => new Date(ms).toISOString();
function text(value, max) {
    return typeof value === 'string'
        ? value.replace(/\s+/gu, ' ').trim().slice(0, max)
        : '';
}
function tagsOf(value) {
    if (!Array.isArray(value))
        return [];
    const out = [];
    for (const item of value) {
        const tag = text(item, 12).replace(/\s+/gu, '');
        if (tag === '' || out.includes(tag))
            continue;
        out.push(tag);
        if (out.length >= 4)
            break;
    }
    return out;
}
function questionsOf(value) {
    if (!Array.isArray(value))
        return [];
    return value
        .map((item) => text(item, 80))
        .filter((item) => item !== '')
        .slice(0, 3);
}
function queriesOf(value) {
    if (!Array.isArray(value))
        return [];
    const out = [];
    for (const item of value) {
        const query = text(item, 40);
        if (query === '' || out.includes(query))
            continue;
        out.push(query);
        if (out.length >= LEARN_TOPIC_POLICY.sourceQueryHistory)
            break;
    }
    return out;
}
const STOP_REASONS = new Set([
    'depth', 'stalled', 'series', 'done', 'migrated', 'quota', 'source', 'saturated', 'unsearchable',
]);
function normalizeTopic(raw) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const value = raw;
    const id = text(value['id'], 80);
    const label = text(value['label'], 40);
    if (id === '' || label === '')
        return undefined;
    let status = value['status'] === 'parked' || value['status'] === 'closed' ? value['status'] : 'active';
    const rawBudget = Number.isFinite(value['depthBudget'])
        ? Math.max(1, Math.round(Number(value['depthBudget'])))
        : LEARN_TOPIC_POLICY.topicDepth;
    const depthBudget = Math.min(LEARN_TOPIC_POLICY.topicDepth, rawBudget);
    const depth = Math.max(0, Math.round(Number(value['depth']) || 0));
    const stalled = Math.max(0, Math.round(Number(value['stalled']) || 0));
    const at = text(value['createdAt'], 40) || new Date(0).toISOString();
    const updatedAt = text(value['updatedAt'], 40) || at;
    let stopReason = STOP_REASONS.has(value['stopReason'])
        ? value['stopReason']
        : undefined;
    let stoppedAt = text(value['stoppedAt'], 40);
    if (depth >= depthBudget) {
        status = 'closed';
        stopReason = 'depth';
        stoppedAt = stoppedAt || updatedAt;
    }
    else if (status === 'active' && stalled >= LEARN_TOPIC_POLICY.maxStalled) {
        status = 'closed';
        stopReason = 'saturated';
        stoppedAt = stoppedAt || updatedAt;
    }
    const heldAt = status === 'parked' ? text(value['heldAt'], 40) : '';
    return {
        id,
        label,
        question: text(value['question'], 120),
        seriesId: text(value['seriesId'], 80),
        seriesLabel: text(value['seriesLabel'], 40),
        domain: text(value['domain'], 20),
        tags: tagsOf(value['tags']),
        status,
        depth,
        depthBudget,
        openQuestions: questionsOf(value['openQuestions']),
        stalled,
        sourceMisses: Math.max(0, Math.round(Number(value['sourceMisses']) || 0)),
        usedQueries: queriesOf(value['usedQueries']),
        createdAt: at,
        updatedAt,
        ...(text(value['lastAt'], 40) === '' ? {} : { lastAt: text(value['lastAt'], 40) }),
        ...(stopReason === undefined ? {} : { stopReason }),
        ...(heldAt === '' ? {} : { heldAt }),
        ...(stoppedAt === '' ? {} : { stoppedAt }),
        revives: Math.max(0, Math.round(Number(value['revives']) || 0)),
        ...(text(value['digestId'], 80) === '' ? {} : { digestId: text(value['digestId'], 80) }),
        ...(text(value['digestError'], 200) === '' ? {} : { digestError: text(value['digestError'], 200) }),
        ...(text(value['digestRetryAt'], 40) === '' ? {} : { digestRetryAt: text(value['digestRetryAt'], 40) }),
        ...(Number.isFinite(Number(value['digestAttempts'])) && Number(value['digestAttempts']) > 0
            ? { digestAttempts: Math.round(Number(value['digestAttempts'])) }
            : {}),
        ...(text(value['threadHeadId'], 80) === '' ? {} : { threadHeadId: text(value['threadHeadId'], 80) }),
    };
}
function normalizeSeries(raw) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const value = raw;
    const id = text(value['id'], 80);
    const label = text(value['label'], 40);
    if (id === '' || label === '')
        return undefined;
    return {
        id,
        label,
        domain: text(value['domain'], 20),
        createdAt: text(value['createdAt'], 40) || new Date(0).toISOString(),
        ...(Number(value['depthBonus']) > 0 ? { depthBonus: Math.round(Number(value['depthBonus'])) } : {}),
    };
}
export function normalizeBoard(raw) {
    if (typeof raw !== 'object' || raw === null)
        return emptyTopicBoard();
    const value = raw;
    const topics = Array.isArray(value['topics'])
        ? value['topics'].map(normalizeTopic).filter((topic) => topic !== undefined)
        : [];
    const series = Array.isArray(value['series'])
        ? value['series'].map(normalizeSeries).filter((item) => item !== undefined)
        : [];
    const recent = Array.isArray(value['recent'])
        ? value['recent'].flatMap((item) => {
            if (typeof item !== 'object' || item === null)
                return [];
            const row = item;
            const at = text(row['at'], 40);
            const topicId = text(row['topicId'], 80);
            if (at === '' || topicId === '')
                return [];
            return [{
                    at,
                    topicId,
                    seriesId: text(row['seriesId'], 80),
                    domain: text(row['domain'], 20),
                }];
        }).slice(-LEARN_TOPIC_POLICY.maxRecent)
        : [];
    return {
        version: 1,
        topics: topics.slice(-LEARN_TOPIC_POLICY.maxTopics),
        series,
        recent,
        ...(value['legacyTeaMigrated'] === true ? { legacyTeaMigrated: true } : {}),
        ...(text(value['legacyTeaMigratedAt'], 40) === '' ? {} : { legacyTeaMigratedAt: text(value['legacyTeaMigratedAt'], 40) }),
        ...(text(value['updatedAt'], 40) === '' ? {} : { updatedAt: text(value['updatedAt'], 40) }),
    };
}
export function loadTopicBoard(ledger) {
    return normalizeBoard(ledger.read(LEDGER_KEYS.learnTopics));
}
export function saveTopicBoard(ledger, board) {
    const next = normalizeBoard({ ...board, updatedAt: new Date().toISOString() });
    return ledger.update(LEDGER_KEYS.learnTopics, () => next) ?? board;
}
export function seriesDepth(board, seriesId) {
    return board.topics
        .filter((topic) => topic.seriesId === seriesId)
        .reduce((sum, topic) => sum + topic.depth, 0);
}
export function blockedDomains(board, now) {
    const rows = board.recent.filter((row) => {
        const at = Date.parse(row.at);
        return Number.isFinite(at) && now - at <= LEARN_TOPIC_POLICY.quotaWindowMs;
    });
    const blocked = [];
    if (rows.length >= LEARN_TOPIC_POLICY.quotaMinRuns) {
        const counts = new Map();
        for (const row of rows) {
            if (row.domain === '')
                continue;
            counts.set(row.domain, (counts.get(row.domain) ?? 0) + 1);
        }
        for (const [domain, count] of counts) {
            if (count / rows.length >= LEARN_TOPIC_POLICY.quotaShare)
                blocked.push(domain);
        }
    }
    if (board.legacyTeaMigratedAt !== undefined) {
        const migratedAt = Date.parse(board.legacyTeaMigratedAt);
        if (Number.isFinite(migratedAt) && now - migratedAt <= LEARN_TOPIC_POLICY.quotaWindowMs && !blocked.includes('茶')) {
            blocked.push('茶');
        }
    }
    return blocked;
}
export function blockedSeries(board) {
    return board.series
        .filter((series) => {
        const topics = board.topics.filter((topic) => topic.seriesId === series.id);
        const migratedOut = topics.length > 0 &&
            topics.every((topic) => topic.status === 'closed' && topic.stopReason === 'migrated');
        return migratedOut || seriesDepth(board, series.id) >= seriesBudget(board, series.id);
    })
        .map((series) => series.id);
}
function lastAtOf(topic) {
    const at = Date.parse(topic.lastAt ?? topic.createdAt);
    return Number.isFinite(at) ? at : 0;
}
export function pickTopic(board, now, options) {
    const allowNew = options?.allowNew !== false;
    const blockedDomain = blockedDomains(board, now);
    const blockedSerie = blockedSeries(board);
    const active = board.topics.filter((topic) => topic.status === 'active');
    const eligible = pickEligible(board);
    if (eligible.length > 0)
        return { kind: 'topic', topic: eligible[0] };
    if (!allowNew)
        return { kind: 'idle', reason: '有积压待整理，先整理存量再开新题' };
    if (active.length < LEARN_TOPIC_POLICY.maxActive) {
        return {
            kind: 'new',
            reason: active.length === 0 ? 'empty' : active.length < LEARN_TOPIC_POLICY.minActive ? 'below-min' : 'blocked',
            blockedDomains: blockedDomain,
            blockedSeries: blockedSerie,
        };
    }
    const park = active
        .filter((topic) => topic.depth < topic.depthBudget)
        .sort((left, right) => lastAtOf(left) - lastAtOf(right))[0];
    if (park !== undefined)
        return { kind: 'park', topic: park, reason: 'quota' };
    return { kind: 'idle', reason: '所有主题都到预算或连续空页，且没有可腾的 active 题' };
}
function newId(prefix, at) {
    return `${prefix}-${Date.parse(at).toString(36)}-${randomUUID().slice(0, 6)}`;
}
function ensureSeries(board, label, domain, at) {
    const existing = board.series.find((series) => series.label === label && series.domain === domain);
    if (existing !== undefined)
        return existing;
    const series = { id: newId('series', at), label, domain, createdAt: at };
    board.series.push(series);
    return series;
}
export function addTopic(board, draft, now, options) {
    const label = text(draft.label, 40);
    const question = text(draft.question, 120);
    const seriesLabel = text(draft.seriesLabel, 40);
    const domain = text(draft.domain, 20);
    if (label === '' || question === '' || seriesLabel === '' || domain === '')
        return undefined;
    const duplicate = board.topics.find((topic) => topic.status !== 'closed' && (topic.label === label || topic.question === question));
    if (duplicate !== undefined)
        return undefined;
    const active = board.topics.filter((topic) => topic.status === 'active').length;
    if (active >= LEARN_TOPIC_POLICY.maxActive)
        return undefined;
    const at = iso(now);
    const existing = board.series.find((series) => series.label === seriesLabel && series.domain === domain);
    if (existing !== undefined && !options?.ignoreSeriesBudget && blockedSeries(board).includes(existing.id))
        return undefined;
    const series = ensureSeries(board, seriesLabel, domain, at);
    if (!options?.ignoreSeriesBudget && seriesDepth(board, series.id) >= seriesBudget(board, series.id))
        return undefined;
    const topic = {
        id: newId('topic', at),
        label,
        question,
        seriesId: series.id,
        seriesLabel: series.label,
        domain,
        tags: tagsOf(draft.tags),
        status: 'active',
        depth: 0,
        depthBudget: LEARN_TOPIC_POLICY.topicDepth,
        openQuestions: questionsOf(draft.openQuestions).length === 0 ? [question] : questionsOf(draft.openQuestions),
        stalled: 0,
        sourceMisses: 0,
        usedQueries: [],
        revives: 0,
        createdAt: at,
        updatedAt: at,
        ...(draft.threadHeadId === undefined ? {} : { threadHeadId: draft.threadHeadId }),
    };
    board.topics.push(topic);
    return topic;
}
export function linkTopic(board, topicId, headId, question, now) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined || topic.status === 'closed')
        return false;
    if (topic.threadHeadId !== undefined && topic.threadHeadId !== headId)
        return false;
    const said = text(question, 120);
    if (said === '')
        return false;
    const key = normQuestion(said);
    const exists = topic.openQuestions.some((item) => normQuestion(item) === key);
    if (!exists) {
        if (topic.openQuestions.length >= MAX_OPEN_QUESTIONS)
            return false;
        topic.openQuestions.push(said);
    }
    topic.threadHeadId = headId;
    topic.updatedAt = iso(now);
    return true;
}
export function sameQuestion(left, right) {
    return normQuestion(left) === normQuestion(right);
}
export function topicFromKeyword(keyword, now) {
    const word = text(keyword, 40);
    if (word === '')
        return undefined;
    return {
        label: `弄清「${word}」`,
        question: `「${word}」里还有哪一步没有弄明白？`,
        seriesLabel: `固定关键词·${word}`.slice(0, 40),
        domain: '固定关键词',
        tags: [word],
        openQuestions: [`「${word}」里还有哪一步没有弄明白？`],
    };
}
const MAX_OPEN_QUESTIONS = 3;
function normQuestion(value) {
    return value.replace(/\s+/gu, ' ').trim().replace(/[？?。.!！]+$/u, '');
}
function applyAnswers(topic, evidence) {
    const said = new Set((evidence.answered ?? []).map(normQuestion).filter((item) => item !== ''));
    const before = topic.openQuestions.length;
    const kept = topic.openQuestions.filter((question) => !said.has(normQuestion(question)));
    const answered = before - kept.length;
    const fresh = (evidence.newQuestions ?? [])[0];
    let added = 0;
    if (fresh !== undefined) {
        const key = normQuestion(fresh);
        const exists = key === '' || kept.some((question) => normQuestion(question) === key);
        if (!exists && kept.length < MAX_OPEN_QUESTIONS) {
            kept.push(text(fresh, 80));
            added = 1;
        }
    }
    topic.openQuestions = kept;
    return { answered, added };
}
export function settleTopic(board, topicId, outcome, now, evidence) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined)
        return undefined;
    if (outcome === 'error') {
        return { topic, midDigest: false };
    }
    const at = iso(now);
    topic.depth += 1;
    topic.lastAt = at;
    topic.updatedAt = at;
    let progressed = true;
    if (outcome === 'progress' && evidence !== undefined) {
        const delta = applyAnswers(topic, evidence);
        progressed = delta.answered > 0 || delta.added > 0;
    }
    if (outcome === 'progress')
        topic.stalled = progressed ? 0 : topic.stalled + 1;
    if (outcome === 'stalled')
        topic.stalled += 1;
    board.recent.push({ at, topicId: topic.id, seriesId: topic.seriesId, domain: topic.domain });
    board.recent = board.recent.slice(-LEARN_TOPIC_POLICY.maxRecent);
    let close;
    if (outcome === 'progress' && topic.openQuestions.length === 0) {
        close = 'done';
    }
    else if (topic.stalled >= LEARN_TOPIC_POLICY.maxStalled) {
        close = 'saturated';
    }
    else if (topic.depth >= topic.depthBudget) {
        close = 'depth';
    }
    else if (seriesDepth(board, topic.seriesId) >= seriesBudget(board, topic.seriesId)) {
        close = 'series';
    }
    if (close !== undefined)
        closeTopic(topic, close, now);
    const midDigest = close === undefined && topic.status === 'active' &&
        topic.depth > 0 && topic.depth % LEARN_TOPIC_POLICY.digestEvery === 0;
    return { topic, ...(close === undefined ? {} : { close }), midDigest };
}
export function touchTopic(board, topicId, now) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined)
        return;
    const at = iso(now);
    topic.lastAt = at;
    topic.updatedAt = at;
    board.recent.push({ at, topicId: topic.id, seriesId: topic.seriesId, domain: topic.domain });
    board.recent = board.recent.slice(-LEARN_TOPIC_POLICY.maxRecent);
}
export function markTopicDigest(board, topicId, digestId, error, now) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined)
        return;
    topic.updatedAt = iso(now);
    if (digestId !== undefined && digestId !== '')
        topic.digestId = digestId;
    if (error !== undefined && error !== '') {
        const attempts = (topic.digestAttempts ?? 0) + 1;
        const delay = Math.min(LEARN_TOPIC_POLICY.digestRetryMaxMs, LEARN_TOPIC_POLICY.digestRetryBaseMs * 2 ** (attempts - 1));
        topic.digestError = error.slice(0, 200);
        topic.digestAttempts = attempts;
        topic.digestRetryAt = iso(now + delay);
    }
    else if (digestId !== undefined) {
        delete topic.digestError;
        delete topic.digestRetryAt;
        delete topic.digestAttempts;
    }
}
export function pruneBoard(board) {
    const active = board.topics.filter((topic) => topic.status === 'active');
    const parked = board.topics.filter((topic) => topic.status === 'parked');
    const closed = board.topics
        .filter((topic) => topic.status === 'closed')
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const keep = new Set([...active, ...parked].map((topic) => topic.id));
    for (const topic of closed) {
        if (keep.size >= LEARN_TOPIC_POLICY.maxTopics)
            break;
        keep.add(topic.id);
    }
    board.topics = board.topics.filter((topic) => keep.has(topic.id)).slice(-LEARN_TOPIC_POLICY.maxTopics);
    const series = new Set(board.topics.map((topic) => topic.seriesId));
    board.series = board.series.filter((item) => series.has(item.id)).slice(-40);
}
export function boardStatus(board) {
    const order = { active: 0, parked: 1, closed: 2 };
    const topics = [...board.topics]
        .sort((left, right) => order[left.status] - order[right.status] || (right.lastAt ?? right.createdAt).localeCompare(left.lastAt ?? left.createdAt))
        .map(topicView);
    const series = board.series.map((item) => seriesView(board, item));
    return { topics, series };
}
