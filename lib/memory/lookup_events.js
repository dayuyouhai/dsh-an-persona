import { eventKey } from './vector/keys.js';
import { eventText } from './vector/entries.js';
import { inRange, lineHits, rankEntries } from './lookup_kernel.js';
import { preferSql, queryKind } from './lookup_source.js';
import { localDay, localTime, localTimeAgo } from '../core/time.js';
function eventMeta(ctx, matched) {
    const source = ctx.deps.events;
    const repeatCount = new Map();
    const firstById = new Map();
    const ids = matched.map((event) => event.id).filter((id) => typeof id === 'string' && id !== '');
    const firstIds = matched
        .map((event) => event.repeatOf)
        .filter((id) => typeof id === 'string' && id !== '');
    if (ids.length > 0 && source.repeatCounts !== undefined) {
        for (const [id, count] of source.repeatCounts(ids))
            repeatCount.set(id, count);
    }
    if (firstIds.length > 0 && source.byIds !== undefined) {
        for (const [id, event] of source.byIds([...new Set(firstIds)])) {
            firstById.set(id, { title: event.title, at: event.at });
        }
    }
    return { repeatCount, firstById };
}
function fullEventMeta(all) {
    const repeatCount = new Map();
    const firstById = new Map();
    for (const event of all) {
        if (typeof event.id === 'string' && event.id !== '') {
            firstById.set(event.id, { title: event.title, at: event.at });
        }
        if (typeof event.repeatOf === 'string' && event.repeatOf !== '') {
            repeatCount.set(event.repeatOf, (repeatCount.get(event.repeatOf) ?? 0) + 1);
        }
    }
    return { repeatCount, firstById };
}
export function renderEvents(ctx) {
    const { deps, query, needles, limit, oldest, since, until, mode, vector } = ctx;
    const sql = queryKind(deps.records, 'event', query, {
        limit,
        oldest,
        since,
        until,
        scope: ctx.sourceScope,
    });
    const useSql = preferSql(sql, { limit, query });
    const candidates = useSql ? sql : deps.events();
    const now = deps.now?.() ?? Date.now();
    const meta = useSql
        ? eventMeta(ctx, candidates)
        : fullEventMeta(candidates);
    const repeatCount = meta.repeatCount;
    const firstById = meta.firstById;
    const ranked = candidates
        .filter((event) => inRange(event.at, since, until))
        .map((event) => ({
        item: event,
        key: eventKey(event.id, event.at, event.title),
        text: eventText(event),
    }));
    const matched = rankEntries(ranked, {
        mode,
        needles: useSql ? [] : needles,
        query,
        vector,
        index: deps.vectors?.('events'),
        limit,
        oldest,
        ...(useSql ? { sortLexical: (list) => list } : {}),
    }).map((row) => row.item);
    if (matched.length === 0)
        return [];
    return lineHits(ctx, matched.map((event) => {
        const lines = [`${localTimeAgo(event.at, now)}  ${event.title}`, `  ${event.what}`];
        if (event.stance !== undefined && event.stance !== '')
            lines.push(`  我那时：${event.stance}`);
        if (event.from !== undefined && localDay(event.from, now) !== localDay(event.at, now)) {
            lines.push(`  从 ${localTime(event.from, now)} 起就在说这件事`);
        }
        if (typeof event.weight === 'number' && event.weight >= 4)
            lines.push('  这件事我记得很牢。');
        const times = typeof event.id === 'string' ? repeatCount.get(event.id) : undefined;
        if (times !== undefined)
            lines.push(`  这类事后来又有过 ${times} 回。`);
        const first = typeof event.repeatOf === 'string' ? firstById.get(event.repeatOf) : undefined;
        if (first !== undefined) {
            const sameDay = localDay(first.at, now) === localDay(event.at, now);
            const sameTitle = first.title.trim() === event.title.trim();
            if (!(sameDay && sameTitle)) {
                lines.push(sameTitle ? `  头一回是 ${localDay(first.at, now)}。` : `  头一回是 ${localDay(first.at, now)}：${first.title}`);
            }
        }
        return { text: lines.join('\n'), at: event.at, id: typeof event.id === 'string' ? event.id : '', provenance: 'derived' };
    }));
}
