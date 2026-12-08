import { mindKey } from './vector/keys.js';
import { mindText } from './vector/entries.js';
import { inRange, lineHits, rankEntries } from './lookup_kernel.js';
import { localDay } from '../core/time.js';
export function renderMind(ctx) {
    const { deps, query, needles, limit, oldest, since, until, mode, vector } = ctx;
    const rows = deps.mind?.() ?? [];
    const rank = (left, right) => {
        const leftLive = left.supersededBy === undefined ? 0 : 1;
        const rightLive = right.supersededBy === undefined ? 0 : 1;
        return leftLive - rightLive || right.lastAt.localeCompare(left.lastAt);
    };
    const ranked = rows
        .filter((row) => inRange(row.lastAt, since, until))
        .map((row) => ({ item: row, key: mindKey(row.id, row.text), text: mindText(row) }));
    const matched = rankEntries(ranked, {
        mode,
        needles,
        query,
        vector,
        index: deps.vectors?.('mind'),
        limit,
        oldest,
        sortLexical: (list) => oldest
            ? [...list]
                .sort((left, right) => left.item.lastAt.localeCompare(right.item.lastAt))
                .slice(0, limit)
            : [...list].sort((left, right) => rank(left.item, right.item)).slice(0, limit),
    }).map((row) => row.item);
    if (matched.length === 0)
        return [];
    deps.onMindHit?.(matched.flatMap((row) => (row.id === undefined ? [] : [row.id])));
    const nowMs = deps.now?.() ?? Date.now();
    const heatOf = (row) => {
        if (row.supersededBy !== undefined)
            return '被新的想法取代';
        const at = Date.parse(row.lastAt);
        if (Number.isNaN(at))
            return '有一阵了';
        const days = (nowMs - at) / 86_400_000;
        if (days <= 7)
            return '最近还在想';
        if (days <= 30)
            return '有一阵没提了';
        return '沉下去了';
    };
    return lineHits(ctx, matched.map((row) => {
        const state = row.kind === 'imagine' ? '想象（不是事实）' : heatOf(row);
        const since = row.firstAt === '' ? '' : localDay(row.firstAt, nowMs);
        const head = `${state}：${row.text}${since === '' ? '' : `（${since} 起，想起 ${row.hits} 次）`}`;
        return { text: row.why === '' ? head : `${head}\n  因为：${row.why}`, id: row.id ?? '', at: row.lastAt };
    }));
}
