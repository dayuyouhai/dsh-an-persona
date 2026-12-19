export const MAX_IMPRESSIONS = 40;
export const MAX_TERMS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
const SALIENCE_HALF_LIFE_DAYS = 60;
export const SALIENCE_FLOOR = 0.5;
const SUPPRESSED_FACTOR = 0.3;
export const PENDING_TTL_DAYS = 90;
export const IMPRESSION_KINDS = ['pattern', 'behavior', 'habit', 'schedule', 'preference', 'dislike', 'boundary', 'pending', 'fact'];
export const DRAFT_IMPRESSION_KINDS = IMPRESSION_KINDS.filter((kind) => kind !== 'fact');
export const round2 = (value) => Math.round(value * 100) / 100;
export function impressionId(kind, text) {
    let hash = 0;
    for (const char of text)
        hash = (hash * 31 + (char.codePointAt(0) ?? 0)) | 0;
    return `${kind}-${Math.abs(hash).toString(36)}`;
}
export function termId(text, side = 'owner') {
    const source = side === 'owner' ? text : `${side}:${text}`;
    let hash = 0;
    for (const char of source)
        hash = (hash * 31 + (char.codePointAt(0) ?? 0)) | 0;
    return `t-${Math.abs(hash).toString(36)}`;
}
export function clampWeight(value) {
    if (typeof value !== 'number' || !Number.isFinite(value))
        return 3;
    return Math.max(1, Math.min(5, Math.round(value)));
}
export function salienceOf(item, now = Date.now()) {
    const base = Math.max(1, Math.min(5, item.weight)) / 5;
    const at = Date.parse(item.lastAt);
    const ageDays = Number.isNaN(at) ? 0 : Math.max(0, (now - at) / DAY_MS);
    const freshness = Math.pow(0.5, ageDays / SALIENCE_HALF_LIFE_DAYS);
    const suppressed = item.supersededBy === undefined ? 1 : SUPPRESSED_FACTOR;
    return round2(base * freshness * suppressed);
}
export function activeImpressions(list, now = Date.now()) {
    return [...list]
        .filter((item) => item.closed !== true && item.forgottenAt === undefined)
        .sort((left, right) => salienceOf(right, now) - salienceOf(left, now) || right.hits - left.hits);
}
export function judgmentImpressions(list, now = Date.now()) {
    return activeImpressions(list, now).filter((item) => item.kind !== 'pending' && item.kind !== 'fact' && item.supersededBy === undefined);
}
export function isOpenPending(item, now = Date.now()) {
    if (item.kind !== 'pending' || item.closed === true)
        return false;
    const at = Date.parse(item.lastAt);
    if (Number.isNaN(at))
        return true;
    return now - at <= PENDING_TTL_DAYS * DAY_MS;
}
export function closeImpressions(list, ids, now = new Date().toISOString()) {
    if (ids.length === 0)
        return list;
    const targets = new Set(ids.filter((id) => id !== ''));
    if (targets.size === 0)
        return list;
    let hit = false;
    const next = list.map((item) => {
        if (targets.has(item.id) && item.closed !== true) {
            hit = true;
            return { ...item, closed: true, lastAt: now };
        }
        return item;
    });
    return hit ? next : list;
}
export function briefImpression(list, now = Date.now()) {
    const active = activeImpressions(list, now);
    const pending = active.find((item) => isOpenPending(item, now) &&
        salienceOf(item, now) >= SALIENCE_FLOOR &&
        (item.dueAt !== undefined || item.hits >= 2 || Number.isNaN(Date.parse(item.lastAt)) || now - Date.parse(item.lastAt) <= 7 * DAY_MS));
    if (pending !== undefined)
        return pending;
    const top = active[0];
    return top !== undefined && salienceOf(top, now) >= SALIENCE_FLOOR ? top : undefined;
}
export function termsOf(card) {
    return [...card.terms]
        .filter((item) => item.side === 'owner' && item.supersededBy === undefined && item.text !== '')
        .sort((a, b) => b.hits - a.hits || b.lastAt.localeCompare(a.lastAt))
        .map((item) => item.text);
}
export function selfTermsOf(card) {
    const list = Array.isArray(card.selfTerms) ? card.selfTerms : [];
    return [...list]
        .filter((item) => item.side === 'self' && item.supersededBy === undefined && item.text !== '')
        .sort((a, b) => b.hits - a.hits || b.lastAt.localeCompare(a.lastAt))
        .map((item) => item.text);
}
export function selfRefsOf(card) {
    const list = Array.isArray(card.selfRefs) ? card.selfRefs : [];
    return [...list]
        .filter((item) => item.side === 'selfref' && item.supersededBy === undefined && item.text !== '')
        .sort((a, b) => b.lastAt.localeCompare(a.lastAt) || b.hits - a.hits)
        .map((item) => item.text);
}
export function mergeTerm(list, input, basedOn, now = new Date().toISOString(), side = 'owner') {
    const text = input.text.trim();
    if (text === '')
        return list;
    const why = input.why.trim();
    if (why === '')
        return list;
    const existing = list.find((item) => item.text === text && item.side === side);
    if (existing !== undefined) {
        return list.map((item) => item === existing
            ? {
                ...item,
                hits: item.hits + 1,
                lastAt: now,
                supersededBy: undefined, supersededAt: undefined,
                why: item.why === '' ? why.slice(0, 200) : item.why,
                basedOn: item.basedOn.length === 0 ? [...new Set(basedOn)].slice(0, 8) : item.basedOn,
            }
            : item);
    }
    const next = {
        id: termId(text, side),
        text,
        side,
        why: why.slice(0, 200),
        basedOn: [...new Set(basedOn)].slice(0, 8),
        hits: 1,
        firstAt: now,
        lastAt: now,
    };
    const target = (input.replaces ?? '').trim();
    const replaced = target === '' ? undefined : list.find((item) => item.text === target && item.side === side);
    const merged = list.map((item) => replaced !== undefined && item.text === replaced.text ? { ...item, supersededBy: next.id } : item);
    merged.push(next);
    if (merged.length <= MAX_TERMS)
        return merged;
    const doomed = [...merged].sort((left, right) => (left.supersededBy === undefined ? 1 : 0) - (right.supersededBy === undefined ? 1 : 0) ||
        left.hits - right.hits ||
        left.lastAt.localeCompare(right.lastAt))[0];
    return doomed === undefined ? merged : merged.filter((item) => item !== doomed);
}
export function cancelTerms(list, texts) {
    const wanted = new Set(texts.map((item) => item.trim()).filter((text) => text !== ''));
    if (wanted.size === 0)
        return { list, hits: 0 };
    let hits = 0;
    const next = list.map((item) => {
        if (item.supersededBy !== undefined || !wanted.has(item.text))
            return item;
        hits += 1;
        return { ...item, supersededBy: item.id, supersededAt: new Date().toISOString() };
    });
    return { list: hits === 0 ? list : next, hits };
}
export function countTermUse(list, said, now = new Date().toISOString()) {
    if (list.length === 0 || said === '')
        return { list, hits: 0 };
    let changed = 0;
    const next = list.map((item) => {
        if (item.supersededBy !== undefined || item.text === '')
            return item;
        const times = said.split(item.text).length - 1;
        if (times === 0)
            return item;
        changed += 1;
        return { ...item, hits: item.hits + times, lastAt: now };
    });
    return changed === 0 ? { list, hits: 0 } : { list: next, hits: changed };
}
export function normalizeTerms(input, side = 'owner') {
    if (!Array.isArray(input))
        return [];
    const out = [];
    const seen = new Set();
    const rawSuperseded = [];
    for (const item of input) {
        if (typeof item === 'string') {
            const text = item.trim();
            if (text === '' || seen.has(text))
                continue;
            seen.add(text);
            out.push({ id: termId(text, side), text, side, why: '', basedOn: [], hits: 1, firstAt: '', lastAt: '' });
            continue;
        }
        if (typeof item !== 'object' || item === null)
            continue;
        const row = item;
        const text = typeof row['text'] === 'string' ? row['text'].trim() : '';
        if (text === '' || seen.has(text))
            continue;
        seen.add(text);
        const entry = {
            id: typeof row['id'] === 'string' && row['id'] !== '' ? row['id'] : termId(text, side),
            text,
            side,
            why: typeof row['why'] === 'string' ? row['why'] : '',
            basedOn: Array.isArray(row['basedOn'])
                ? row['basedOn'].filter((value) => typeof value === 'string')
                : [],
            hits: typeof row['hits'] === 'number' && Number.isFinite(row['hits']) ? Math.max(1, Math.round(row['hits'])) : 1,
            firstAt: typeof row['firstAt'] === 'string' ? row['firstAt'] : '',
            lastAt: typeof row['lastAt'] === 'string' ? row['lastAt'] : '',
        };
        out.push(entry);
        const superseded = row['supersededBy'];
        if (typeof superseded === 'string' && superseded !== '')
            rawSuperseded.push({ entry, value: superseded });
        if (typeof row['supersededAt'] === 'string' && row['supersededAt'] !== '')
            entry.supersededAt = row['supersededAt'];
        if (out.length >= MAX_TERMS)
            break;
    }
    const byText = new Map(out.map((entry) => [entry.text, entry.id]));
    const ids = new Set(out.map((entry) => entry.id));
    for (const { entry, value } of rawSuperseded) {
        const resolved = ids.has(value) ? value : byText.get(value);
        if (resolved !== undefined)
            entry.supersededBy = resolved;
    }
    return out;
}
