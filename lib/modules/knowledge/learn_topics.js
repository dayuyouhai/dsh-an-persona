import { randomUUID } from 'node:crypto';
import { LEARN_TOPIC_POLICY, emptyTopicBoard, seriesView, topicView, } from '../../core/learn_topic.js';
import { LEDGER_KEYS } from '../../memory/db/ledger.js';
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
    const status = value['status'] === 'parked' || value['status'] === 'closed' ? value['status'] : 'active';
    const depthBudget = Number.isFinite(value['depthBudget'])
        ? Math.max(1, Math.min(200, Math.round(Number(value['depthBudget']))))
        : LEARN_TOPIC_POLICY.topicDepth;
    const at = text(value['createdAt'], 40) || new Date(0).toISOString();
    return {
        id,
        label,
        question: text(value['question'], 120),
        seriesId: text(value['seriesId'], 80),
        seriesLabel: text(value['seriesLabel'], 40),
        domain: text(value['domain'], 20),
        tags: tagsOf(value['tags']),
        status,
        depth: Math.max(0, Math.round(Number(value['depth']) || 0)),
        depthBudget,
        openQuestions: questionsOf(value['openQuestions']),
        stalled: Math.max(0, Math.round(Number(value['stalled']) || 0)),
        sourceMisses: Math.max(0, Math.round(Number(value['sourceMisses']) || 0)),
        usedQueries: queriesOf(value['usedQueries']),
        createdAt: at,
        updatedAt: text(value['updatedAt'], 40) || at,
        ...(text(value['lastAt'], 40) === '' ? {} : { lastAt: text(value['lastAt'], 40) }),
        ...(STOP_REASONS.has(value['stopReason']) ? { stopReason: value['stopReason'] } : {}),
        ...(text(value['heldAt'], 40) === '' ? {} : { heldAt: text(value['heldAt'], 40) }),
        ...(text(value['digestId'], 80) === '' ? {} : { digestId: text(value['digestId'], 80) }),
        ...(text(value['digestError'], 200) === '' ? {} : { digestError: text(value['digestError'], 200) }),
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
        return migratedOut || seriesDepth(board, series.id) >= LEARN_TOPIC_POLICY.seriesDepth;
    })
        .map((series) => series.id);
}
function consecutive(board, key, value) {
    let count = 0;
    for (let i = board.recent.length - 1; i >= 0; i -= 1) {
        if (board.recent[i][key] !== value)
            break;
        count += 1;
    }
    return count;
}
function lastAtOf(topic) {
    const at = Date.parse(topic.lastAt ?? topic.createdAt);
    return Number.isFinite(at) ? at : 0;
}
function pickEligible(board, blockedDomain, blockedSerie) {
    return board.topics
        .filter((topic) => topic.status === 'active')
        .filter((topic) => topic.depth < topic.depthBudget && topic.stalled < LEARN_TOPIC_POLICY.maxStalled)
        .filter((topic) => !blockedDomain.includes(topic.domain))
        .filter((topic) => !blockedSerie.includes(topic.seriesId))
        .filter((topic) => consecutive(board, 'topicId', topic.id) < 2)
        .filter((topic) => consecutive(board, 'seriesId', topic.seriesId) < 4)
        .sort((left, right) => lastAtOf(left) - lastAtOf(right) || left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id));
}
export function pickTopic(board, now) {
    const blockedDomain = blockedDomains(board, now);
    const blockedSerie = blockedSeries(board);
    const active = board.topics.filter((topic) => topic.status === 'active');
    const eligible = pickEligible(board, blockedDomain, blockedSerie);
    if (active.length < LEARN_TOPIC_POLICY.minActive) {
        return {
            kind: 'new',
            reason: active.length === 0 ? 'empty' : 'below-min',
            blockedDomains: blockedDomain,
            blockedSeries: blockedSerie,
            ...(eligible.length === 0 ? {} : { fallback: eligible[0] }),
        };
    }
    if (eligible.length > 0)
        return { kind: 'topic', topic: eligible[0] };
    if (active.length < LEARN_TOPIC_POLICY.maxActive) {
        return { kind: 'new', reason: 'blocked', blockedDomains: blockedDomain, blockedSeries: blockedSerie };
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
    if (!options?.ignoreSeriesBudget && seriesDepth(board, series.id) >= LEARN_TOPIC_POLICY.seriesDepth)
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
        createdAt: at,
        updatedAt: at,
    };
    board.topics.push(topic);
    return topic;
}
export function topicFromKeyword(keyword, now) {
    const word = text(keyword, 40);
    if (word === '')
        return undefined;
    return {
        label: `弄清「${word}」`,
        question: `「${word}」里还有哪一步没有弄明白？`,
        seriesLabel: '固定关键词',
        domain: '固定关键词',
        tags: [word],
        openQuestions: [`「${word}」里还有哪一步没有弄明白？`],
    };
}
export function settleTopic(board, topicId, outcome, now) {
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
    if (outcome === 'progress')
        topic.stalled = 0;
    if (outcome === 'stalled')
        topic.stalled += 1;
    board.recent.push({ at, topicId: topic.id, seriesId: topic.seriesId, domain: topic.domain });
    board.recent = board.recent.slice(-LEARN_TOPIC_POLICY.maxRecent);
    let close;
    if (outcome === 'stalled' && topic.stalled >= LEARN_TOPIC_POLICY.maxStalled) {
        close = 'saturated';
    }
    else if (topic.depth >= topic.depthBudget) {
        close = 'depth';
    }
    else if (seriesDepth(board, topic.seriesId) >= LEARN_TOPIC_POLICY.seriesDepth) {
        close = 'series';
    }
    if (close !== undefined) {
        topic.status = 'closed';
        topic.stopReason = close;
        topic.updatedAt = at;
    }
    const midDigest = close === undefined && topic.status === 'active' &&
        topic.depth > 0 && topic.depth % LEARN_TOPIC_POLICY.digestEvery === 0;
    return { topic, ...(close === undefined ? {} : { close }), midDigest };
}
export function parkTopic(board, topicId, reason, now) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined)
        return undefined;
    const parked = reason === 'quota' || reason === 'source';
    topic.status = parked ? 'parked' : 'closed';
    topic.stopReason = reason;
    if (parked)
        topic.heldAt = iso(now);
    else
        delete topic.heldAt;
    topic.updatedAt = iso(now);
    return topic;
}
export function noteSourceMiss(board, topicId, query, now) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined)
        return undefined;
    const word = text(query, 40);
    if (word !== '' && !topic.usedQueries.includes(word)) {
        topic.usedQueries = [...topic.usedQueries, word].slice(-LEARN_TOPIC_POLICY.sourceQueryHistory);
    }
    topic.sourceMisses += 1;
    topic.updatedAt = iso(now);
    if (topic.sourceMisses < LEARN_TOPIC_POLICY.maxSourceMisses) {
        return { topic, midDigest: false };
    }
    topic.status = 'closed';
    topic.stopReason = 'unsearchable';
    return { topic, close: 'unsearchable', midDigest: false };
}
export function resetSourceMisses(board, topicId) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined)
        return;
    topic.sourceMisses = 0;
    topic.usedQueries = [];
}
export function reviveParked(board, now, opts) {
    const activeCount = () => board.topics.filter((topic) => topic.status === 'active').length;
    const candidates = board.topics
        .filter((topic) => topic.status === 'parked')
        .filter((topic) => topic.stopReason === 'source' || topic.stopReason === 'quota')
        .sort((left, right) => lastAtOf(left) - lastAtOf(right) || left.createdAt.localeCompare(right.createdAt));
    let revived = 0;
    for (const topic of candidates) {
        if (activeCount() >= LEARN_TOPIC_POLICY.maxActive)
            break;
        if (topic.stopReason === 'source' && !opts.source)
            continue;
        if (topic.stopReason === 'quota') {
            if (!opts.quota)
                continue;
            const held = Date.parse(topic.heldAt ?? topic.updatedAt);
            if (!Number.isFinite(held) || now - held < LEARN_TOPIC_POLICY.quotaWindowMs)
                continue;
        }
        topic.status = 'active';
        topic.stalled = 0;
        topic.sourceMisses = 0;
        topic.usedQueries = [];
        delete topic.stopReason;
        delete topic.heldAt;
        topic.updatedAt = iso(now);
        revived += 1;
    }
    return revived;
}
export function markTopicDigest(board, topicId, digestId, error, now) {
    const topic = board.topics.find((item) => item.id === topicId);
    if (topic === undefined)
        return;
    topic.updatedAt = iso(now);
    if (digestId !== undefined && digestId !== '')
        topic.digestId = digestId;
    if (error !== undefined && error !== '')
        topic.digestError = error.slice(0, 200);
    else if (digestId !== undefined)
        delete topic.digestError;
}
export function pruneBoard(board) {
    const active = board.topics.filter((topic) => topic.status === 'active');
    const parked = board.topics.filter((topic) => topic.status === 'parked').slice(-20);
    const closed = board.topics.filter((topic) => topic.status === 'closed').slice(-20);
    const keep = new Set([...active, ...parked, ...closed].map((topic) => topic.id));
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
