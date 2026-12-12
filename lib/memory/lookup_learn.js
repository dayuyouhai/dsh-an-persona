import { learnKey } from './vector/keys.js';
import { learnText } from './vector/entries.js';
import { inRange, lineHits, rankEntries } from './lookup_kernel.js';
import { queryKind } from './lookup_source.js';
import { contentBigrams } from './expand.js';
import { localTimeAgo } from '../core/time.js';
const MAX_TITLE = 40;
const MAX_CONTENT = 220;
const MAX_TAIL = 90;
function clip(text, max) {
    const flat = (text ?? '').replace(/\s+/gu, ' ').trim();
    return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}
function active(entry) {
    return (entry.supersededBy ?? '').trim() === ''
        && (entry.droppedAt ?? '').trim() === ''
        && entry.sourceMissing !== true;
}
function sourceLine(entry) {
    const source = entry.source;
    if (source.kind === 'url')
        return `网页「${clip(source.name === '' ? source.url : source.name, 60)}」`;
    if (source.kind === 'attachment')
        return `他发的「${clip(source.name, 60)}」`;
    if (source.kind === 'search') {
        const count = source.sources?.length ?? 0;
        const names = (source.sources ?? []).slice(0, 3).map((item) => item.title).join('、');
        return `搜索「${clip(source.keyword ?? source.name, 40)}」的 ${count} 条来源${names === '' ? '' : `（${clip(names, 60)}）`}`;
    }
    if (source.kind === 'local')
        return `本地文件「${clip(source.path ?? source.name, 80)}」`;
    if (source.kind === 'digest')
        return `主题整理「${clip(source.name, 60)}」`;
    return '一段话';
}
function renderRow(entry, now) {
    const when = localTimeAgo(entry.at, now);
    const tail = [
        clip(entry.insight, MAX_TAIL) === '' ? '' : `心得：${clip(entry.insight, MAX_TAIL)}`,
        clip(entry.idea, MAX_TAIL) === '' ? '' : `想法：${clip(entry.idea, MAX_TAIL)}`,
        clip(entry.usage, MAX_TAIL) === '' ? '' : `用法：${clip(entry.usage, MAX_TAIL)}`,
    ].filter((part) => part !== '').join('  ');
    const tags = entry.tags.length === 0 ? '' : `  #${entry.tags.join(' #')}`;
    return `${when}  【学问】${clip(entry.title, MAX_TITLE)}：${clip(entry.content, MAX_CONTENT)}` +
        `${tail === '' ? '' : `  ${tail}`}  来源：${sourceLine(entry)}${tags}`;
}
const HARD_CHARS = /[什么怎吗呢吧我你他的了是有过这那个们还就又都也很大太说做把被给对能会要想在到和与着得地没不是如果因所而]/gu;
const GENERIC_WORDS = /学习|学到|学会|学过|知识|方法|技巧|步骤|东西|事情|经验|道理|教训|最近|这阵|近期|这几天|近来|刚刚|刚才|一下|一些|哪些|哪个|几件|几条|教|学/gu;
function keywordOf(query) {
    return query
        .replace(HARD_CHARS, ' ')
        .replace(GENERIC_WORDS, ' ')
        .replace(/\s+/gu, ' ')
        .trim();
}
export function renderLearn(ctx) {
    const { deps, query, limit, oldest, since, until } = ctx;
    const now = deps.now?.() ?? Date.now();
    const keyword = keywordOf(query);
    if (keyword === '') {
        const recent = (deps.records?.list('learn', {
            limit: limit * 6,
            ...(since === undefined ? {} : { since }),
            ...(until === undefined ? {} : { until }),
        }) ?? [])
            .filter(active)
            .sort((left, right) => (oldest ? left.at.localeCompare(right.at) : right.at.localeCompare(left.at)));
        const picked = [];
        const titles = new Set();
        for (const entry of recent) {
            const title = clip(entry.title, MAX_TITLE);
            if (titles.has(title))
                continue;
            titles.add(title);
            picked.push(entry);
            if (picked.length >= limit)
                break;
        }
        if (picked.length > 0) {
            return lineHits(ctx, picked.map((entry) => ({ text: renderRow(entry, now), id: entry.id, at: entry.at })));
        }
    }
    const sql = keyword === ''
        ? []
        : queryKind(deps.records, 'learn', keyword, {
            limit: limit * 5,
            oldest,
            since,
            until,
            scope: ctx.sourceScope,
        }) ?? [];
    const sqlActive = sql.filter(active);
    const pool = sqlActive.length > 0 ? sqlActive : (deps.knowledge?.() ?? []).filter(active);
    const grams = contentBigrams(keyword === '' ? query : keyword);
    if (grams.length > 0) {
        const scored = pool
            .filter((entry) => inRange(entry.at, since, until))
            .map((entry) => {
            const text = `${entry.title} ${entry.content} ${entry.insight ?? ''} ${entry.idea ?? ''} ${entry.usage ?? ''} ${entry.tags.join(' ')}`;
            let score = 0;
            for (const gram of grams)
                if (text.includes(gram))
                    score += 1;
            return { entry, score };
        })
            .filter((one) => one.score > 0)
            .sort((left, right) => right.score - left.score || right.entry.at.localeCompare(left.entry.at))
            .slice(0, limit);
        if (scored.length < limit && /学|知识|方法|技巧|步骤|教|纠错/u.test(query)) {
            const seen = new Set(scored.map((one) => one.entry.id));
            const recent = (deps.records?.list('learn', { limit: limit * 4 }) ?? [])
                .filter((entry) => active(entry) && inRange(entry.at, since, until) && !seen.has(entry.id))
                .sort((left, right) => right.at.localeCompare(left.at));
            const titles = new Set(scored.map((one) => clip(one.entry.title, MAX_TITLE)));
            for (const entry of recent) {
                if (scored.length >= limit)
                    break;
                const title = clip(entry.title, MAX_TITLE);
                if (titles.has(title))
                    continue;
                titles.add(title);
                scored.push({ entry, score: 0 });
            }
        }
        if (scored.length > 0) {
            return lineHits(ctx, scored.map((one) => ({ text: renderRow(one.entry, now), id: one.entry.id, at: one.entry.at })));
        }
    }
    return renderRanked(ctx, pool, sql.length > 0);
}
function renderRanked(ctx, rows, useSql) {
    const { deps, needles, limit, oldest, since, until, mode, vector, query } = ctx;
    const now = deps.now?.() ?? Date.now();
    const ranked = rows
        .filter((row) => inRange(row.at, since, until))
        .map((row) => ({ item: row, key: learnKey(row.id), text: learnText(row) }));
    const matched = rankEntries(ranked, {
        mode,
        needles: useSql ? [] : needles,
        query,
        vector,
        index: deps.vectors?.('learn'),
        limit,
        oldest,
        sortLexical: useSql
            ? (list) => list
            : (list) => {
                const byTime = [...list].sort((left, right) => left.item.at.localeCompare(right.item.at));
                return oldest ? byTime.slice(0, limit) : byTime.slice(-limit).reverse();
            },
    }).map((row) => row.item);
    if (matched.length === 0)
        return [];
    return lineHits(ctx, matched.map((row) => ({ text: renderRow(row, now), id: row.id, at: row.at })));
}
