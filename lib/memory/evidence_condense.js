import { localDateKey } from '../core/time.js';
import { contentKeyOf } from './recall_rerank.js';
const MIN_COVER = 8;
function bodyOf(item) {
    return (item.full.trim() === '' ? item.raw.text : item.full).trim();
}
function placeOf(item, deps) {
    const at = item.raw.at.trim();
    if (at === '')
        return '';
    const session = deps.summary?.sessionAt(at);
    if (session !== undefined)
        return `s:${session.from}`;
    return `d:${localDateKey(at)}`;
}
function foldedItem(group) {
    const ordered = [...group].sort((left, right) => left.raw.at.localeCompare(right.raw.at));
    const first = ordered[0];
    const text = ordered.map(bodyOf).join('\n');
    const slots = [...new Set(ordered.flatMap((item) => item.slots ?? [item.slot]))];
    const labels = [...new Set(ordered.flatMap((item) => [
            ...(item.label === undefined ? [] : [item.label]),
            ...(item.labels ?? []),
        ]))];
    const day = localDateKey(first.raw.at);
    return {
        slot: first.slot,
        ...(slots.length > 1 ? { slots } : {}),
        status: ordered.some((item) => item.status === 'hit') ? 'hit' : 'weak',
        hit: { ...first.raw, handle: first.hit.handle ?? '', text, focus: text },
        raw: first.raw,
        full: text,
        claim: `${ordered.length} 句（${day}）：${bodyOf(first).slice(0, 20)}`,
        score: Math.max(...ordered.map((item) => item.score ?? 0)),
        ...(labels.length === 0 ? {} : { label: labels[0] }),
        ...(labels.length > 1 ? { labels } : {}),
    };
}
function foldChats(items, deps) {
    const groups = new Map();
    for (const item of items) {
        if (item.raw.kind !== 'chat' || item.slot === 'summary' || item.ambient === true)
            continue;
        const key = placeOf(item, deps);
        if (key === '')
            continue;
        const group = groups.get(key);
        if (group === undefined)
            groups.set(key, [item]);
        else
            group.push(item);
    }
    const byFirst = new Map();
    for (const group of groups.values()) {
        if (group.length < 2)
            continue;
        const folded = foldedItem(group);
        for (const item of group)
            byFirst.set(item, folded);
    }
    if (byFirst.size === 0)
        return items;
    const out = [];
    const emitted = new Set();
    for (const item of items) {
        const folded = byFirst.get(item);
        if (folded === undefined) {
            out.push(item);
            continue;
        }
        if (emitted.has(folded))
            continue;
        emitted.add(folded);
        out.push(folded);
    }
    return out;
}
function normalized(item) {
    return bodyOf(item)
        .replace(/\s+/gu, '')
        .replace(/【[^】]{1,12}】/gu, '')
        .replace(/^\d{1,2}月\d{1,2}日\d{1,2}:\d{2}(（[^）]*）)?/u, '');
}
function dropCovered(items) {
    const kept = [];
    for (const item of items) {
        const body = normalized(item);
        let covered = false;
        for (let at = 0; at < kept.length; at += 1) {
            const other = kept[at];
            const short = body.length <= other.body.length ? body : other.body;
            const long = body.length <= other.body.length ? other.body : body;
            if (short.length < MIN_COVER || !long.includes(short))
                continue;
            covered = true;
            if (body.length > other.body.length)
                kept[at] = { item, body };
            break;
        }
        if (!covered)
            kept.push({ item, body });
    }
    return kept.map((row) => row.item);
}
export function mergeEvidenceTags(prior, next) {
    const label = prior.label ?? next.label;
    const labels = [...new Set([
            ...(prior.label === undefined ? [] : [prior.label]),
            ...(prior.labels ?? []),
            ...(next.label === undefined ? [] : [next.label]),
            ...(next.labels ?? []),
        ])];
    return {
        ...prior,
        ...(label === undefined ? {} : { label }),
        ...(labels.length > 1 ? { labels } : {}),
    };
}
function uniqueByKey(items) {
    const at = new Map();
    const out = [];
    for (const item of items) {
        const key = contentKeyOf(item.raw);
        const prior = at.get(key);
        if (prior === undefined) {
            at.set(key, out.length);
            out.push(item);
            continue;
        }
        out[prior] = mergeEvidenceTags(out[prior], item);
    }
    return out;
}
export function condenseItems(items, deps) {
    return dropCovered(foldChats(uniqueByKey(items), deps));
}
