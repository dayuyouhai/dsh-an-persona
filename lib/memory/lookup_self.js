import { subjectiveKey } from './vector/keys.js';
import { subjectiveText } from './vector/entries.js';
import { inRange, lineHits, needlesOf, rankEntries, vectorSupplement, createScorer } from './lookup_kernel.js';
import { searchSelfFacts } from './fact_search.js';
import { cardRefOf, cardTextOf } from './answer_card.js';
import { localTime } from '../core/time.js';
export const SELF_KEYS = ['mood', 'thought', 'own', 'relation'];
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
        const hits = searchSelfFacts({
            query,
            limit,
            current,
            ...(deps.factLabels === undefined ? {} : { labelsFor: (key) => deps.factLabels?.labelsFor(key) ?? [] }),
            ...(deps.chatById === undefined ? {} : { chatById: deps.chatById }),
        });
        return hits.length === 0
            ? []
            : lineHits(ctx, hits.map((hit) => ({
                text: cardTextOf(hit.card),
                at: hit.at,
                id: hit.id,
                evidence: hit.evidence.map((item) => item.chatId),
                provenance: 'statement',
                trusted: true,
                card: cardRefOf(hit.card),
            })));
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
