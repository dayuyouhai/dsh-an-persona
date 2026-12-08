import { IMPRESSION_KINDS, MAX_IMPRESSIONS, clampWeight, impressionId, judgmentImpressions, salienceOf, } from './people_belief.js';
import { mergeQuotes } from './people_facts.js';
const KIND_SHARE = {
    pattern: 16,
    behavior: 6,
    habit: 6,
    schedule: 4,
    preference: 6,
    dislike: 6,
    boundary: 4,
};
const TWIN_KINDS = new Set(['pattern', 'behavior', 'habit', 'preference']);
function compactOf(text) {
    return text.replace(/[^\p{Script=Han}A-Za-z0-9]/gu, '');
}
export function nearVerbatim(left, right) {
    const a = compactOf(left);
    const b = compactOf(right);
    if (a === '' || b === '')
        return false;
    if (a === b)
        return true;
    if (a.length < 8 || b.length < 8)
        return false;
    const bag = new Map();
    for (let index = 0; index + 1 < a.length; index += 1) {
        const gram = a.slice(index, index + 2);
        bag.set(gram, (bag.get(gram) ?? 0) + 1);
    }
    let hit = 0;
    for (let index = 0; index + 1 < b.length; index += 1) {
        const gram = b.slice(index, index + 2);
        const count = bag.get(gram) ?? 0;
        if (count > 0) {
            hit += 1;
            bag.set(gram, count - 1);
        }
    }
    return (2 * hit) / (a.length - 1 + b.length - 1) >= 0.9;
}
const twinOf = (left, kind, text) => (left.kind === kind || (TWIN_KINDS.has(left.kind) && TWIN_KINDS.has(kind))) && nearVerbatim(left.text, text);
export function mergeImpressionDetailed(list, input, basedOn, now = new Date().toISOString()) {
    const text = input.text.trim();
    if (text === '')
        return { list, touched: false, evicted: 0 };
    const why = input.why.trim();
    if (why === '')
        return { list, touched: false, evicted: 0 };
    const kind = IMPRESSION_KINDS.includes(input.kind) ? input.kind : 'pattern';
    const existing = list.find((item) => item.kind === kind && item.text === text && item.closed !== true)
        ?? list.find((item) => item.closed !== true && twinOf(item, kind, text));
    if (existing !== undefined) {
        const quotes = mergeQuotes(existing.quotes, input.quotes);
        return {
            list: list.map((item) => item === existing
                ? {
                    ...item,
                    hits: kind === 'fact' ? item.hits : item.hits + 1,
                    lastAt: now,
                    weight: Math.max(item.weight, clampWeight(input.weight)),
                    supersededBy: undefined,
                    forgottenAt: undefined,
                    ...(quotes.length === 0 ? {} : { quotes }),
                }
                : item),
            touched: true,
            evicted: 0,
        };
    }
    const next = {
        id: impressionId(kind, text),
        kind,
        text,
        why: why.slice(0, 200),
        basedOn: [...new Set(basedOn)].slice(0, 8),
        weight: clampWeight(input.weight),
        hits: 1,
        firstAt: now,
        lastAt: now,
        ...(() => {
            const quotes = mergeQuotes([], input.quotes);
            return quotes.length === 0 ? {} : { quotes };
        })(),
    };
    const target = (input.replaces ?? '').trim();
    const replaced = target === ''
        ? undefined
        : (list.find((item) => item.text === target && item.kind === kind) ?? list.find((item) => item.text === target));
    const merged = list.map((item) => replaced !== undefined && item.id === replaced.id ? { ...item, supersededBy: next.id } : item);
    merged.push(next);
    if (kind === 'pending' || kind === 'fact')
        return { list: merged, touched: true, evicted: 0 };
    const nowMs = Date.parse(now);
    const at = Number.isNaN(nowMs) ? Date.now() : nowMs;
    const active = judgmentImpressions(merged, at);
    const excess = active.length - MAX_IMPRESSIONS;
    if (excess <= 0)
        return { list: merged, touched: true, evicted: 0 };
    const kindCount = new Map();
    for (const item of active)
        kindCount.set(item.kind, (kindCount.get(item.kind) ?? 0) + 1);
    const overShare = (kind) => Math.max(0, (kindCount.get(kind) ?? 0) - (KIND_SHARE[kind] ?? MAX_IMPRESSIONS));
    const candidates = active
        .filter((item) => item.id !== next.id)
        .sort((left, right) => overShare(right.kind) - overShare(left.kind) ||
        salienceOf(left, at) - salienceOf(right, at) ||
        left.lastAt.localeCompare(right.lastAt));
    const doomed = new Set(candidates.slice(0, Math.min(excess, candidates.length)).map((item) => item.id));
    return {
        list: merged.map((item) => (doomed.has(item.id) ? { ...item, forgottenAt: now } : item)),
        touched: true,
        evicted: doomed.size,
    };
}
export function mergeImpression(list, input, basedOn, now = new Date().toISOString()) {
    return mergeImpressionDetailed(list, input, basedOn, now).list;
}
export function mergeJudgmentGroup(list, keepId, mergeIds) {
    const keep = list.find((item) => item.id === keepId && item.closed !== true && item.supersededBy === undefined);
    const targets = new Set(mergeIds.filter((id) => id !== '' && id !== keepId));
    if (keep === undefined || targets.size === 0)
        return { list, touched: false, evicted: 0 };
    const lost = list.filter((item) => targets.has(item.id) && item.closed !== true && item.supersededBy === undefined);
    if (lost.length === 0)
        return { list, touched: false, evicted: 0 };
    let hits = keep.hits;
    let weight = keep.weight;
    let lastAt = keep.lastAt;
    let quotes = keep.quotes;
    for (const item of lost) {
        hits += item.hits;
        weight = Math.max(weight, item.weight);
        if (item.lastAt > lastAt)
            lastAt = item.lastAt;
        quotes = mergeQuotes(quotes, item.quotes);
    }
    return {
        list: list.map((item) => {
            if (item.id === keepId) {
                return {
                    ...item,
                    hits,
                    weight,
                    lastAt,
                    ...(quotes === undefined || quotes.length === 0 ? {} : { quotes }),
                    forgottenAt: undefined,
                };
            }
            if (targets.has(item.id))
                return { ...item, supersededBy: keepId };
            return item;
        }),
        touched: true,
        evicted: 0,
        merged: lost.length,
    };
}
export function mergeImpressions(list, inputs, basedOn) {
    const before = list.length;
    const activeBefore = judgmentImpressions(list).length;
    let evicted = 0;
    const merged = inputs.reduce((items, input) => {
        const result = mergeImpressionDetailed(items, input, basedOn);
        evicted += result.evicted;
        return result.list;
    }, list);
    const notes = [];
    if (merged.length !== before)
        notes.push(`impressions:+${merged.length - before}`);
    const activeAfter = judgmentImpressions(merged).length;
    if (evicted > 0)
        notes.push(`impressions:evicted:${evicted}`);
    if (activeAfter !== activeBefore)
        notes.push(`impressions:${activeAfter}`);
    return { list: merged, notes };
}
