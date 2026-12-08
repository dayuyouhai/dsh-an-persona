import { inRange, lineHits, rankEntries, MAX_LIMIT } from './lookup_kernel.js';
import { localTimeAgo } from '../core/time.js';
const SAID_MAX = 120;
const FALLBACK_WINDOW = 500;
const SELF_TRIGGERS = new Set(['heartbeat', 'timer', 'followup']);
function clip(text) {
    const flat = text.replace(/\s+/gu, ' ').trim();
    return flat.length <= SAID_MAX ? flat : `${flat.slice(0, SAID_MAX)}…`;
}
function block(text) {
    const lines = text
        .replace(/\r\n?/gu, '\n')
        .split('\n')
        .map((line) => line.trimEnd())
        .filter((line) => line.trim() !== '');
    return lines.map((line, index) => (index === 0 ? line : `  ${line}`)).join('\n');
}
function renderRow(row, now) {
    const said = typeof row.said === 'string' ? row.said.trim() : '';
    const anchor = said !== ''
        ? `他：${clip(said)}`
        : SELF_TRIGGERS.has(row.trigger ?? '') ? '那一轮是我自己起的头。' : '';
    const head = `${localTimeAgo(row.at, now)}  ${anchor === '' ? '' : `${anchor}\n  `}我那时想：${block(row.text)}`;
    return head;
}
function keyOf(row) {
    return `${row.at}\u0000${row.text}`;
}
function dedupe(rows) {
    const seen = new Set();
    const out = [];
    for (const row of rows) {
        const key = keyOf(row);
        if (seen.has(key))
            continue;
        seen.add(key);
        out.push(row);
    }
    return out;
}
export function renderThink(ctx) {
    const { deps, query, needles, limit, oldest, since, until, mode } = ctx;
    const source = deps.think;
    if (source === undefined)
        return [];
    const now = deps.now?.() ?? Date.now();
    let rows;
    if (query !== '' && source.search !== undefined) {
        const hits = dedupe(source
            .search(query, { since, until, limit: MAX_LIMIT })
            .filter((row) => inRange(row.at, since, until)));
        if (hits.length === 0)
            return [];
        rows = oldest
            ? [...hits].sort((left, right) => left.at.localeCompare(right.at)).slice(0, limit)
            : hits.slice(0, limit);
    }
    else if (needles.length === 0) {
        rows = source.rows({ limit, oldest, ...(since === undefined ? {} : { since }), ...(until === undefined ? {} : { until }) });
        if (rows.length === 0)
            return [];
    }
    else {
        const window = source.rows({ limit: FALLBACK_WINDOW, ...(since === undefined ? {} : { since }), ...(until === undefined ? {} : { until }) });
        const candidates = window.map((row) => ({
            item: row,
            key: keyOf(row),
            text: `${row.text} ${row.said ?? ''}`,
        }));
        rows = rankEntries(candidates, {
            mode,
            needles,
            query,
            limit,
            oldest,
            sortLexical: (list) => oldest
                ? [...list].sort((left, right) => left.item.at.localeCompare(right.item.at)).slice(0, limit)
                : [...list].sort((left, right) => left.item.at.localeCompare(right.item.at)).slice(-limit),
        }).map((row) => row.item);
        if (rows.length === 0)
            return [];
    }
    return lineHits(ctx, rows.map((row) => ({ text: renderRow(row, now), at: row.at })));
}
