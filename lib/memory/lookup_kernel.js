import { tooShortForVector } from './vector/index.js';
import { createKeyScorer } from './vector/score.js';
import { LOOKUP_SCOPES, LOOKUP_SCOPE_NAMES, LOOKUP_KINDS, lineHits, hitsText, } from './lookup_hit.js';
import { planNeedles, planQuery } from './query_plan.js';
export { LOOKUP_SCOPES, LOOKUP_SCOPE_NAMES, LOOKUP_KINDS, lineHits, hitsText };
export const DEFAULT_LIMIT = 8;
export const MAX_LIMIT = 20;
export function clampLimit(raw) {
    if (raw === undefined || !Number.isFinite(raw))
        return DEFAULT_LIMIT;
    return Math.max(1, Math.min(MAX_LIMIT, Math.round(raw)));
}
export function inRange(at, since, until) {
    if (since !== undefined && at < since)
        return false;
    if (until !== undefined && at > until)
        return false;
    return true;
}
export function needlesOf(query) {
    return planNeedles(planQuery(query));
}
export function matches(text, needles) {
    if (needles.length === 0)
        return true;
    const lower = text.toLowerCase();
    return needles.some((needle) => lower.includes(needle));
}
export const HYBRID_MIN_SCORE = 0.4;
export function createScorer(index, vector, query) {
    if (index === undefined || vector === undefined || tooShortForVector(query))
        return undefined;
    return createKeyScorer(index, vector);
}
export function vectorSupplement(candidates, baseKeys, scoreOf, max) {
    if (max <= 0)
        return [];
    return candidates
        .filter((entry) => !baseKeys.has(entry.key))
        .map((entry) => ({ entry, score: scoreOf(entry.key) }))
        .filter((row) => row.score !== undefined && row.score >= HYBRID_MIN_SCORE)
        .sort((left, right) => right.score - left.score)
        .slice(0, max)
        .map((row) => row.entry);
}
export function rankEntries(entries, options) {
    const { mode, needles, query, vector, index, limit, oldest } = options;
    const takeLexical = (list) => options.sortLexical !== undefined
        ? options.sortLexical(list)
        : oldest
            ? list.slice(0, limit)
            : list.slice(-limit).reverse();
    const lexical = needles.length === 0 ? entries : entries.filter((entry) => matches(entry.text, needles));
    const lexicalKeys = new Set(lexical.map((entry) => entry.key));
    const scoreOf = mode === 'lexical' ? undefined : createScorer(index, vector, query);
    if (scoreOf === undefined)
        return takeLexical(lexical);
    if (mode === 'vector') {
        const scored = entries
            .map((entry) => ({ entry, score: scoreOf(entry.key) }))
            .filter((row) => row.score !== undefined)
            .sort((left, right) => right.score - left.score)
            .slice(0, limit)
            .map((row) => row.entry);
        return scored.length === 0 ? takeLexical(lexical) : oldest ? [...scored].reverse() : scored;
    }
    const base = takeLexical(lexical);
    if (base.length >= limit)
        return base;
    const supplement = vectorSupplement(entries, lexicalKeys, scoreOf, limit - base.length);
    return [...base, ...supplement];
}
