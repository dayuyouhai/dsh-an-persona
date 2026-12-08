import { contentBigrams, expandTerms } from './expand.js';
import { handleOf } from './recall_rerank.js';
export function recallExpand(deps, slot, vector) {
    const out = [];
    for (const word of expandTerms(slot.query)) {
        if (out.length >= slot.limit)
            break;
        const hits = deps.lookup({
            kinds: ['chat'],
            query: word,
            limit: 3,
            ...(vector === undefined ? {} : { vector }),
            ...(slot.since === undefined ? {} : { since: slot.since }),
            ...(slot.until === undefined ? {} : { until: slot.until }),
        });
        for (const hit of hits) {
            if (out.length >= slot.limit)
                break;
            if (!hit.text.includes(word))
                continue;
            if (deps.muted.has(handleOf(hit)))
                continue;
            out.push(hit);
        }
    }
    return out;
}
export function recallBm25(deps, slot, vector) {
    const hits = deps.lookup({
        kinds: ['chat'],
        query: slot.query,
        limit: slot.limit,
        lexicalOnly: true,
        ...(vector === undefined ? {} : { vector }),
        ...(slot.since === undefined ? {} : { since: slot.since }),
        ...(slot.until === undefined ? {} : { until: slot.until }),
    });
    return hits.filter((hit) => !deps.muted.has(handleOf(hit))).slice(0, slot.limit);
}
export function recallLiteral(deps, slot, vector) {
    const grams = contentBigrams(slot.query);
    if (grams.length === 0)
        return [];
    return deps.lookup({
        kinds: ['chat'],
        query: slot.query,
        limit: 10,
        ...(vector === undefined ? {} : { vector }),
        ...(slot.since === undefined ? {} : { since: slot.since }),
        ...(slot.until === undefined ? {} : { until: slot.until }),
    })
        .filter((hit) => !deps.muted.has(handleOf(hit)))
        .map((hit) => ({ hit, n: grams.filter((gram) => hit.text.includes(gram)).length }))
        .filter((one) => one.n >= 2)
        .sort((left, right) => right.n - left.n || left.hit.text.length - right.hit.text.length)
        .slice(0, slot.limit)
        .map((one) => one.hit);
}
