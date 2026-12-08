import { fileKey } from './vector/keys.js';
import { fileText } from './vector/entries.js';
import { inRange, lineHits, rankEntries } from './lookup_kernel.js';
import { preferSql, queryKind } from './lookup_source.js';
import { localTimeAgo } from '../core/time.js';
const MAX_CONTEXT_CHARS = 80;
const MAX_INLINE_EXCERPT = 120;
function oneLine(text, max) {
    const flat = (text ?? '').replace(/\s+/gu, ' ').trim();
    return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}
function sizeText(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0)
        return '0 B';
    if (bytes < 1024)
        return `${bytes} B`;
    if (bytes < 1024 * 1024)
        return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
function renderRow(row, now) {
    const when = localTimeAgo(row.at, now);
    const kind = row.mime.startsWith('image/') ? 'image' : 'file';
    const caption = row.caption?.trim() ?? '';
    const excerpt = oneLine(row.excerpt, MAX_INLINE_EXCERPT);
    const context = oneLine(row.context, MAX_CONTEXT_CHARS);
    const head = kind === 'image'
        ? caption === '' ? '一张图' : `一张图：${caption}`
        : `一个文件「${row.name}」（${sizeText(row.bytes)}）${excerpt === '' ? '' : `：${excerpt}`}`;
    const nameTail = kind === 'image' && caption !== '' && row.name !== '' ? `  文件名：${row.name}` : '';
    const contextTail = context === '' ? '' : `  当时说：${context}`;
    return `${when}  ${head}${nameTail}${contextTail}`;
}
export function renderFile(ctx) {
    const { deps, query, needles, limit, oldest, since, until, mode, vector, onFiles } = ctx;
    const sql = queryKind(deps.records, 'file', query, {
        limit,
        oldest,
        since,
        until,
        scope: ctx.sourceScope,
    });
    const useSql = preferSql(sql, { limit, query });
    const rows = useSql ? sql : deps.files?.() ?? [];
    const now = deps.now?.() ?? Date.now();
    const ranked = rows
        .filter((row) => inRange(row.at, since, until))
        .map((row) => ({ item: row, key: fileKey(row.id), text: fileText(row) }));
    const matched = rankEntries(ranked, {
        mode,
        needles: useSql ? [] : needles,
        query,
        vector,
        index: deps.vectors?.('file'),
        limit,
        oldest,
        sortLexical: useSql
            ? (list) => list
            : (list) => {
                const byTime = [...list].sort((left, right) => left.item.at.localeCompare(right.item.at));
                return oldest ? byTime.slice(0, limit) : byTime.slice(-limit).reverse();
            },
    }).map((row) => row.item);
    onFiles?.(matched);
    if (matched.length === 0)
        return [];
    return lineHits(ctx, matched.map((row) => ({ text: renderRow(row, now), id: row.id, at: row.at })));
}
