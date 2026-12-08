import { baseKeyOf, chatKey, chatKeyAt } from './vector/keys.js';
import { attachmentNote, chatText } from './vector/entries.js';
import { inRange, lineHits, rankEntries } from './lookup_kernel.js';
import { cueChannelsFor } from './lookup_cues.js';
import { fuseRanked, fuseWeighted } from './fusion.js';
import { DEFAULT_VECTOR_QUOTA, pickWithQuota, vectorSlotsFor } from './lookup_quota.js';
import { CONTEXT_AFTER_MAX, CONTEXT_BEFORE, segmentAround } from './lookup_segment.js';
import { appendChunks } from './lookup_chunk.js';
import { contentHashOf } from './content_hash.js';
import { needleWeight } from './needle_weight.js';
import { sharesQuery } from './recall_rerank.js';
import { roughTokens } from './token_budget.js';
import { localTimeAgo } from '../core/time.js';
import { tooShortForVector } from './vector/index.js';
import { topVectorKeys } from './vector/score.js';
import { RETRIEVAL_TRACE_VERSION, hitTraceOf, memoryHitTraceOf, queryHashOf, uniqueContentCount, } from './retrieval_trace.js';
const CONTEXT_BUDGET = 12_000;
const CHAT_CANDIDATES = 200;
const CHAT_VECTOR_MIN = 0.4;
const PASSAGE_MIN_CHARS = 200;
const PASSAGE_WEIGHT = 1.6;
function keyOf(row) {
    return chatKey(row.at, row.role, row.text);
}
function finish(rows, ctx, channels, note, stream, provenanceByKey) {
    const hits = rows.length === 0 ? [] : lineHits(ctx, renderRows(rows, ctx, stream, provenanceByKey));
    const allHits = appendChunks(hits, ctx);
    const sink = ctx.deps.onTrace;
    if (sink !== undefined) {
        const now = ctx.deps.now?.() ?? Date.now();
        const builtAt = ctx.deps.indexBuiltAt?.('chat') ?? ctx.deps.vectors?.('chat')?.meta.builtAt;
        const builtMs = builtAt === undefined ? Number.NaN : Date.parse(builtAt);
        const rowByKey = new Map(rows.map((row) => [keyOf(row), row]));
        const selected = allHits.map((hit) => {
            const row = rowByKey.get(hit.id);
            return row === undefined ? memoryHitTraceOf(hit) : hitTraceOf(row);
        });
        sink({
            version: RETRIEVAL_TRACE_VERSION,
            at: new Date(now).toISOString(),
            scope: 'chat',
            queryHash: queryHashOf(ctx.query),
            needles: ctx.needles,
            limit: ctx.limit,
            oldest: ctx.oldest,
            mode: ctx.mode,
            channels,
            selected,
            uniqueSelected: uniqueContentCount(selected),
            ...(ctx.startedAt === undefined ? {} : { durationMs: Math.max(0, Date.now() - ctx.startedAt) }),
            tokensUsed: allHits.reduce((sum, hit) => sum + roughTokens(hit.text), 0),
            ...(builtAt === undefined || !Number.isFinite(builtMs)
                ? {}
                : { indexBuiltAt: builtAt, indexAgeMs: Math.max(0, now - builtMs) }),
            ...(note === undefined ? {} : { note }),
        });
    }
    return allHits;
}
function lineOf(row, now) {
    const note = attachmentNote(row.attachments);
    const tail = note === '' ? '' : `〔${note}〕`;
    return `${localTimeAgo(row.at, now)}  ${row.role === 'user' ? '他' : '我'}：${row.text}${tail}`;
}
function windowOf(row, ctx, stream) {
    const around = ctx.deps.chat.around;
    if (around !== undefined) {
        const rows = around(row, CONTEXT_BEFORE, CONTEXT_AFTER_MAX)
            .filter((item) => inRange(item.at, ctx.since, ctx.until));
        if (rows.length === 0)
            return [row];
        const segment = segmentAround(rows, keyOf(row));
        return segment.some((item) => keyOf(item) === keyOf(row)) ? segment : [row, ...rows];
    }
    if (stream === undefined)
        return [row];
    const at = stream.findIndex((item) => keyOf(item) === keyOf(row));
    if (at < 0)
        return [row];
    return segmentAround(stream.slice(Math.max(0, at - CONTEXT_BEFORE), Math.min(stream.length, at + CONTEXT_AFTER_MAX + 1)), keyOf(row));
}
function mergeWindows(windows) {
    const blocks = [];
    for (const window of windows) {
        const keys = new Set(window.map(keyOf));
        const touched = blocks.filter((block) => [...keys].some((key) => block.keys.has(key)));
        if (touched.length === 0) {
            blocks.push({ rows: [...window], keys });
            continue;
        }
        const rows = [...window];
        const merged = new Set(keys);
        for (const block of touched) {
            for (const row of block.rows) {
                const key = keyOf(row);
                if (merged.has(key))
                    continue;
                merged.add(key);
                rows.push(row);
            }
        }
        rows.sort((left, right) => left.at.localeCompare(right.at));
        const next = [];
        let placed = false;
        for (const block of blocks) {
            if (!touched.includes(block)) {
                next.push(block);
                continue;
            }
            if (!placed) {
                next.push({ rows, keys: merged });
                placed = true;
            }
        }
        blocks.splice(0, blocks.length, ...next);
    }
    return blocks;
}
function withinBudget(rows, hitKeys, left) {
    const hits = [];
    rows.forEach((row, index) => {
        if (hitKeys.has(keyOf(row)))
            hits.push(index);
    });
    const keep = new Set(hits);
    let spent = hits.reduce((sum, index) => sum + (rows[index]?.text.length ?? 0), 0);
    const rest = rows
        .map((row, index) => ({
        index,
        cost: row.text.length,
        distance: hits.length === 0 ? index : Math.min(...hits.map((hit) => Math.abs(index - hit))),
    }))
        .filter((item) => !keep.has(item.index))
        .sort((first, second) => first.distance - second.distance || first.index - second.index);
    for (const item of rest) {
        if (spent + item.cost > left)
            break;
        keep.add(item.index);
        spent += item.cost;
    }
    return rows.filter((_row, index) => keep.has(index));
}
function chatRowsOfHits(hits, chat, since, until, take) {
    if (hits.length === 0)
        return [];
    const scoreByKey = new Map();
    for (const hit of hits) {
        const key = baseKeyOf(hit.key);
        const prev = scoreByKey.get(key);
        if (prev === undefined || hit.score > prev)
            scoreByKey.set(key, hit.score);
    }
    const keys = [...scoreByKey.keys()];
    const rows = chat.byKeys === undefined ? chat.all() : chat.byKeys(keys);
    return rows
        .filter((row) => scoreByKey.has(keyOf(row)) && inRange(row.at, since, until))
        .map((row) => ({ row, score: scoreByKey.get(keyOf(row)) ?? 0 }))
        .filter((item) => item.score >= CHAT_VECTOR_MIN)
        .sort((left, right) => right.score - left.score)
        .slice(0, take)
        .map((item) => item.row);
}
function chatVectorRows(ctx, take) {
    const { deps, query, since, until, vector, mode } = ctx;
    if (mode === 'lexical')
        return [];
    if (vector === undefined || tooShortForVector(query))
        return [];
    const index = deps.vectors?.('chat');
    if (index === undefined)
        return [];
    const hits = topVectorKeys(index, vector, take, (key) => { const at = chatKeyAt(key); return at !== undefined && inRange(at, since, until); });
    if (hits.length === 0)
        return [];
    return chatRowsOfHits(hits, deps.chat, since, until, take);
}
function renderRows(rows, ctx, stream, provenanceByKey) {
    const now = ctx.deps.now?.() ?? Date.now();
    if (rows.length === 0 || ctx.needles.length === 0) {
        return rows.map((row) => {
            const key = keyOf(row);
            const line = lineOf(row, now);
            return {
                text: line,
                at: row.at,
                id: key,
                focus: line,
                focusKey: key,
                provenance: provenanceByKey?.get(key) ?? 'primary',
                contentHash: contentHashOf(row.text),
            };
        });
    }
    const hitKeys = new Set(rows.map(keyOf));
    const focusRows = new Map(rows.map((row) => [keyOf(row), row]));
    const windows = rows.map((row) => windowOf(row, ctx, stream));
    let left = CONTEXT_BUDGET;
    return mergeWindows(windows).map((block) => {
        const chosen = withinBudget(block.rows, hitKeys, left);
        left -= chosen.reduce((sum, row) => sum + row.text.length, 0);
        const focusKey = rows.map(keyOf).find((key) => block.keys.has(key)) ?? (chosen[0] === undefined ? '' : keyOf(chosen[0]));
        const focusRow = focusRows.get(focusKey) ?? chosen[0];
        const focusLine = focusRow === undefined ? '' : lineOf(focusRow, now);
        const provenance = provenanceByKey?.get(focusKey);
        return {
            text: chosen.map((row) => lineOf(row, now)).join('\n'),
            ...(focusRow === undefined ? {} : { at: focusRow.at, id: focusKey }),
            ...(focusLine === '' ? {} : { focus: focusLine, focusKey }),
            ...(provenance === undefined ? {} : { provenance }),
            ...(focusRow === undefined ? {} : { contentHash: contentHashOf(focusRow.text) }),
        };
    });
}
export function renderChat(ctx) {
    const { deps, query, needles, limit, oldest, since, until, mode, vector } = ctx;
    if (deps.chat.search !== undefined && needles.length > 0 && mode !== 'vector') {
        if (ctx.lexicalOnly === true) {
            const rows = deps.chat.search(query, {
                since, until, limit,
                ...(oldest ? { order: 'oldest' } : {}),
            });
            return finish(rows.slice(0, limit), ctx, [
                { name: 'fts', candidates: rows.length, selected: Math.min(rows.length, limit) },
                { name: 'vector', candidates: 0, selected: 0, note: 'lexical-only' },
            ], rows.length === 0 ? 'no-hit' : undefined);
        }
        const seen = new Set();
        const hits = [];
        const needleChannels = [];
        const ftsNeedles = ctx.ftsNeedles ?? needles;
        for (const needle of ftsNeedles) {
            const options = oldest
                ? { since, until, limit, order: 'oldest' }
                : { since, until, limit: CHAT_CANDIDATES };
            const channelSeen = new Set();
            const channelRows = [];
            for (const row of deps.chat.search(needle, options)) {
                const key = keyOf(row);
                if (channelSeen.has(key))
                    continue;
                channelSeen.add(key);
                channelRows.push(row);
                if (seen.has(key))
                    continue;
                seen.add(key);
                hits.push(row);
            }
            if (channelRows.length > 0) {
                const weight = needleWeight(channelRows.length, needle.length);
                needleChannels.push({ name: `fts:${needle}`, items: channelRows, weight });
            }
            needleChannels.push(...cueChannelsFor(needle, channelRows, ftsNeedles));
        }
        const passages = oldest ? [] : hits.filter((row) => row.text.length >= PASSAGE_MIN_CHARS);
        if (passages.length > 0) {
            needleChannels.push({ name: 'passage', items: passages.slice(0, CHAT_CANDIDATES), weight: PASSAGE_WEIGHT });
        }
        const fused = oldest
            ? []
            : fuseWeighted(needleChannels, keyOf, Math.max(limit, 1));
        const statementKeys = new Set(needleChannels
            .filter((channel) => channel.name.startsWith('fact:') || channel.name.startsWith('stmt:') || channel.name.startsWith('pref:'))
            .flatMap((channel) => channel.items.map(keyOf)));
        const provenanceByKey = new Map();
        for (const hit of fused)
            provenanceByKey.set(keyOf(hit.item), statementKeys.has(keyOf(hit.item)) ? 'statement' : 'primary');
        const picked = oldest
            ? [...hits].sort((left, right) => left.at.localeCompare(right.at)).slice(0, limit)
            : fused.map((hit) => hit.item);
        const passageSelected = fused.filter((hit) => hit.channels.includes('passage')).length;
        const quota = deps.vectorQuota?.() ?? DEFAULT_VECTOR_QUOTA;
        const quotaSlots = oldest ? 0 : vectorSlotsFor(limit, quota);
        const channels = [
            { name: 'fts', candidates: hits.length, selected: picked.length },
            { name: 'passages', candidates: passages.length, selected: passageSelected },
        ];
        const vectorRows = oldest ? [] : chatVectorRows(ctx, Math.max(limit, limit * 2));
        if (vectorRows.length === 0) {
            const why = deps.vectors === undefined
                ? 'unavailable'
                : mode === 'lexical'
                    ? 'off'
                    : 'no-candidate';
            channels.push({ name: 'vector', candidates: 0, selected: 0, note: why });
            return finish(picked, ctx, channels, picked.length === 0 ? 'no-hit' : undefined, undefined, provenanceByKey);
        }
        if (!oldest && quotaSlots > 0) {
            const selected = pickWithQuota({
                literal: picked, vector: vectorRows, keyOf, limit, quota,
                strong: (row) => sharesQuery(chatText(row), needles),
            });
            channels.push({ name: 'vector', candidates: vectorRows.length, selected: selected.vectorSelected, note: `quota:${selected.vectorSlots}` });
            if (channels[0] !== undefined)
                channels[0].selected = selected.literalSelected;
            return finish(selected.rows, ctx, channels, selected.rows.length === 0 ? 'no-hit' : undefined, undefined, provenanceByKey);
        }
        if (!oldest) {
            const ftsStrong = picked.filter((row) => sharesQuery(chatText(row), needles));
            const ftsWeak = picked.filter((row) => !sharesQuery(chatText(row), needles));
            const fused = fuseRanked([
                { name: 'fts', items: ftsStrong, weight: 3 },
                { name: 'fts-weak', items: ftsWeak, weight: 1 },
                { name: 'vector', items: vectorRows, weight: 2 },
            ], keyOf, limit);
            const rows = fused.map((hit) => hit.item);
            const vectorSelected = fused.filter((hit) => hit.channels.includes('vector')).length;
            return finish(rows, ctx, [
                ...channels,
                { name: 'vector', candidates: vectorRows.length, selected: vectorSelected, note: 'quota:0' },
            ], rows.length === 0 ? 'no-hit' : undefined, undefined, provenanceByKey);
        }
        return finish(picked, ctx, channels, picked.length === 0 ? 'no-hit' : undefined, undefined, provenanceByKey);
    }
    const tailRows = needles.length === 0 && since === undefined && until === undefined && !oldest && deps.chat.recent !== undefined
        ? deps.chat.recent(Math.max(limit * 4, 32))
        : deps.chat.all();
    const ranked = tailRows
        .filter((row) => inRange(row.at, since, until))
        .map((row) => ({ item: row, key: chatKey(row.at, row.role, row.text), text: chatText(row) }));
    const matched = rankEntries(ranked, {
        mode,
        needles,
        query,
        vector,
        index: needles.length === 0 ? undefined : deps.vectors?.('chat'),
        limit,
        oldest,
        sortLexical: (list) => (oldest ? list.slice(0, limit) : list.slice(-limit)),
    }).map((row) => row.item);
    return finish(matched, ctx, [{ name: 'ranked', candidates: ranked.length, selected: matched.length }], matched.length === 0 ? 'no-hit' : undefined, ranked.map((row) => row.item));
}
