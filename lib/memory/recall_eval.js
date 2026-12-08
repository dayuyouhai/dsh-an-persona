import { queryHashOf } from './retrieval_trace.js';
function normalizeToken(token) {
    return token.trim();
}
function tokenSetOf(hit) {
    const tokens = new Set();
    const id = normalizeToken(hit.id ?? '');
    const kind = normalizeToken(hit.kind ?? '');
    const hash = normalizeToken(hit.contentHash ?? '');
    if (id !== '') {
        tokens.add(`id:${id}`);
        if (kind !== '')
            tokens.add(`key:${kind}:${id}`);
    }
    if (hash !== '')
        tokens.add(`hash:${hash}`);
    return tokens;
}
function topK(observation, k) {
    if (k <= 0)
        return [];
    return observation.selected.slice(0, k);
}
function caseResult(label, observation, traces) {
    const expected = [...new Set(label.expected.map(normalizeToken).filter((token) => token !== ''))];
    const query = label.query ?? '';
    if (observation === undefined) {
        return {
            id: label.id,
            query,
            k: label.k,
            expected,
            matched: [],
            missed: expected,
            recall: 0,
            anyHit: false,
            traces: 0,
            unobserved: true,
        };
    }
    const top = topK(observation, label.k);
    const hitTokens = new Set();
    for (const hit of top) {
        for (const token of tokenSetOf(hit))
            hitTokens.add(token);
    }
    const matched = expected.filter((token) => hitTokens.has(token));
    const missed = expected.filter((token) => !hitTokens.has(token));
    const negative = expected.length === 0;
    return {
        id: label.id,
        query,
        k: label.k,
        expected,
        matched,
        missed,
        recall: negative ? (top.length === 0 ? 1 : 0) : matched.length / expected.length,
        anyHit: negative ? top.length === 0 : matched.length > 0,
        traces,
        observedAt: observation.at,
        unobserved: false,
    };
}
function latestOf(list) {
    let best;
    let bestAt = '';
    for (const item of list) {
        const at = item.at ?? '';
        if (best === undefined || at >= bestAt) {
            best = item;
            bestAt = at;
        }
    }
    return best;
}
export function evaluateRecall(labels, observations) {
    const byHash = new Map();
    for (const observation of observations) {
        const list = byHash.get(observation.queryHash);
        if (list === undefined)
            byHash.set(observation.queryHash, [observation]);
        else
            list.push(observation);
    }
    const results = [];
    for (const label of labels) {
        const list = byHash.get(labelHash(label));
        results.push(caseResult(label, latestOf(list ?? []), list?.length ?? 0));
    }
    const observed = results.filter((item) => !item.unobserved);
    const positives = observed.filter((item) => item.expected.length > 0);
    const negatives = observed.filter((item) => item.expected.length === 0);
    return {
        labels: labels.length,
        traces: observations.length,
        observed: observed.length,
        unobserved: results.length - observed.length,
        positiveObserved: positives.length,
        negativeObserved: negatives.length,
        meanRecall: positives.length === 0
            ? 0
            : positives.reduce((sum, item) => sum + item.recall, 0) / positives.length,
        meanAnyHit: positives.length === 0
            ? 0
            : positives.reduce((sum, item) => sum + (item.anyHit ? 1 : 0), 0) / positives.length,
        negativePass: negatives.filter((item) => item.recall === 1).length,
        negativeTotal: negatives.length,
        cases: results,
    };
}
export function queryHash(labelQuery) {
    return queryHashOf(labelQuery);
}
function labelHash(label) {
    const explicit = (label.queryHash ?? '').trim();
    return explicit !== '' ? explicit : queryHash(label.query ?? '');
}
