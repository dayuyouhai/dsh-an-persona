import { subjectiveKey } from './vector/keys.js';
import { subjectiveText } from './vector/entries.js';
import { inRange, lineHits, needlesOf, rankEntries, vectorSupplement, createScorer } from './lookup_kernel.js';
import { SELF_FACT_KEYS, SELF_FACT_LABELS } from './subjective.js';
import { localTime } from '../core/time.js';
export const SELF_KEYS = ['mood', 'thought', 'own', 'relation'];
function bigramsOf(text) {
    const flat = text.replace(/[^\p{Script=Han}A-Za-z0-9]+/gu, '');
    const out = [];
    for (let index = 0; index + 2 <= flat.length; index += 1)
        out.push(flat.slice(index, index + 2));
    return out;
}
export function renderSelf(ctx) {
    const { deps, query, limit, since, until, mode, vector } = ctx;
    const now = deps.now?.() ?? Date.now();
    const lower = query.toLowerCase();
    const current = deps.subjective.current();
    const asKey = SELF_KEYS.find((key) => key === lower) ?? (current[lower] === undefined ? undefined : lower);
    const filter = asKey === undefined ? needlesOf(query) : [];
    const renderRow = (row) => `${localTime(row.at, now)}  ${row.key}：${row.value}`;
    const hitsOf = (rows) => lineHits(ctx, rows.map((row) => ({ text: renderRow(row), at: row.at, id: row.key })));
    const candidatesOf = (keys) => {
        const rows = [];
        const list = keys === undefined
            ? Object.values(current)
            : keys.map((key) => current[key]).filter((row) => row !== undefined);
        for (const row of list) {
            if (inRange(row.at, since, until))
                rows.push(row);
        }
        return rows;
    };
    if (ctx.selfFacts === true) {
        const grams = bigramsOf(query);
        const facts = SELF_FACT_KEYS
            .map((key) => current[key])
            .filter((row) => row !== undefined);
        if (grams.length === 0)
            return [];
        const rows = facts
            .map((row) => {
            const label = `${SELF_FACT_LABELS[row.key] ?? ''} ${row.label ?? ''}`.trim();
            return {
                row,
                score: grams.filter((one) => row.value.includes(one) || label.includes(one)).length,
            };
        })
            .filter((one) => one.score > 0)
            .sort((left, right) => right.score - left.score || right.row.at.localeCompare(left.row.at))
            .slice(0, limit)
            .map((one) => one.row);
        return rows.length === 0
            ? []
            : lineHits(ctx, rows.map((row) => ({ text: renderRow(row), at: row.at, id: row.key, trusted: true })));
    }
    if (asKey === undefined && query !== '' && deps.subjective.search !== undefined) {
        const hits = deps.subjective
            .search(query, limit)
            .filter((row) => inRange(row.at, since, until))
            .slice(0, limit);
        const scoreOf = mode === 'lexical'
            ? undefined
            : createScorer(deps.vectors?.('subjective'), vector, query);
        if (scoreOf === undefined || hits.length >= limit) {
            return hitsOf(hits);
        }
        const baseKeys = new Set(hits.map((row) => subjectiveKey(row.key, row.at)));
        const candidates = candidatesOf().map((row) => ({
            item: row,
            key: subjectiveKey(row.key, row.at),
            text: subjectiveText(row),
        }));
        const rows = [
            ...hits,
            ...vectorSupplement(candidates, baseKeys, scoreOf, limit - hits.length).map((row) => row.item),
        ];
        if (rows.length === 0)
            return [];
        return hitsOf(rows);
    }
    const candidates = candidatesOf(asKey === undefined ? undefined : [asKey]);
    const rows = asKey !== undefined
        ? [...candidates].sort((left, right) => left.at.localeCompare(right.at)).slice(-limit)
        : rankEntries(candidates.map((row) => ({
            item: row,
            key: subjectiveKey(row.key, row.at),
            text: subjectiveText(row),
        })), {
            mode,
            needles: filter,
            query,
            vector,
            index: deps.vectors?.('subjective'),
            limit,
            oldest: false,
            sortLexical: (list) => [...list]
                .sort((left, right) => left.item.at.localeCompare(right.item.at))
                .slice(-limit),
        }).map((row) => row.item);
    if (rows.length === 0)
        return [];
    return hitsOf(rows);
}
