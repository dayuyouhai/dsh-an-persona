import { textOf } from './db/store.js';
import { OWNED_KINDS } from './record_kinds.js';
import { localDateKey } from '../core/time.js';
import { HYBRID_MIN_SCORE, inRange, lineHits, } from './lookup_kernel.js';
import { baseKeyOf, parseRecordKey } from './vector/keys.js';
import { tooShortForVector } from './vector/index.js';
import { topVectorKeys } from './vector/score.js';
const KIND_LABELS = {
    diary: '每日日记',
    day: '日段',
    session: '会话摘要',
    objective: '笔记',
    growth: '成长记录',
    growth_snapshot: '成长快照',
    drift: '变化记录',
    term_pref: '称呼偏好',
    alias: '别名',
    todo_draft: '待办草稿',
};
const DIARY_MAX_CHARS = 4000;
const OTHER_MAX_CHARS = 600;
const LOGICAL_DATE_KINDS = new Set(['day', 'diary', 'session']);
function asText(value) {
    return typeof value === 'string' ? value.trim() : '';
}
function bodyOf(value) {
    return typeof value === 'object' && value !== null ? value : {};
}
function clip(text, max) {
    return text.length <= max ? text : `${text.slice(0, max).trimEnd()}…`;
}
function dateOf(body, fallback) {
    return asText(body['date']) || (fallback === '' ? '' : localDateKey(fallback));
}
function atOf(body, date) {
    const at = asText(body['at']);
    if (at !== '')
        return at;
    return date === '' ? '' : `${date}T00:00:00.000Z`;
}
function dayWindow(ctx) {
    if (ctx.since === undefined || ctx.until === undefined)
        return undefined;
    return { since: localDateKey(ctx.since), until: localDateKey(ctx.until) };
}
function singleDay(ctx) {
    const window = dayWindow(ctx);
    return window !== undefined && window.since === window.until ? window.since : undefined;
}
function spanOverlaps(from, to, since, until) {
    return from <= until && to >= since;
}
function logicalDateHit(kind, body, ctx) {
    if (!LOGICAL_DATE_KINDS.has(kind) || ctx.since === undefined || ctx.until === undefined) {
        return undefined;
    }
    if (kind === 'session') {
        const from = asText(body['from']);
        const to = asText(body['to']);
        if (from !== '' && to !== '')
            return spanOverlaps(from, to, ctx.since, ctx.until);
    }
    const date = dateOf(body, '');
    if (date === '')
        return undefined;
    const window = dayWindow(ctx);
    if (window === undefined)
        return undefined;
    return date >= window.since && date <= window.until;
}
function idOf(body, kind, date) {
    return asText(body['id']) || (date === '' ? `${kind}:` : `${kind}:${date}`);
}
function textOfRecord(kind, body) {
    const narrative = asText(body['text']) || asText(body['summary']) || textOf(body);
    const max = kind === 'diary' ? DIARY_MAX_CHARS : OTHER_MAX_CHARS;
    return clip(narrative, max);
}
function headerOf(kind, body, date) {
    const label = KIND_LABELS[kind] ?? kind;
    const title = asText(body['title']);
    const head = `${label}${date === '' ? '' : ` ${date}`}`;
    return title === '' ? head : `${head} ${title}`;
}
function rowScope(ctx) {
    return ctx.audience === 'owner' ? undefined : ctx.sourceScope;
}
function readKind(records, ctx, kind, perKind) {
    const scope = rowScope(ctx);
    const byDate = LOGICAL_DATE_KINDS.has(kind) && ctx.since !== undefined && ctx.until !== undefined;
    const since = byDate ? undefined : ctx.since;
    const until = byDate ? undefined : ctx.until;
    const options = {
        ...(since === undefined ? {} : { since }),
        ...(until === undefined ? {} : { until }),
        ...(scope === undefined ? {} : { scope }),
    };
    const take = byDate ? Math.max(perKind * 12, 40) : perKind;
    if (ctx.query.trim() === '') {
        return records.list(kind, {
            ...options,
            limit: take,
            ...(ctx.oldest ? { oldest: true } : {}),
        });
    }
    const fts = records.search(kind, ctx.query, {
        ...options,
        limit: take,
        order: ctx.oldest ? 'oldest' : 'relevance',
    });
    if (kind !== 'diary' || typeof records.searchKeys !== 'function')
        return fts;
    const keyRows = [];
    for (const hit of records.searchKeys(ctx.query, take)) {
        if (hit.kind !== 'diary')
            continue;
        const body = records.get('diary', hit.id);
        if (body === undefined)
            continue;
        if (scope !== undefined && asText(body['scope']) !== scope)
            continue;
        keyRows.push(body);
    }
    if (keyRows.length === 0)
        return fts;
    const seen = new Set();
    const merged = [];
    for (const body of [...keyRows, ...fts]) {
        const id = idOf(bodyOf(body), 'diary', '');
        if (seen.has(id))
            continue;
        seen.add(id);
        merged.push(body);
        if (merged.length >= take)
            break;
    }
    return merged;
}
export function genericKinds(records) {
    return records
        .kinds()
        .map((row) => row.kind)
        .filter((kind) => !OWNED_KINDS.has(kind));
}
function recordVectorCandidates(ctx, generic, take) {
    const index = ctx.deps.vectors?.('records');
    if (index === undefined || ctx.vector === undefined)
        return [];
    if (ctx.mode === 'lexical' || ctx.audience !== 'owner' || tooShortForVector(ctx.query))
        return [];
    const hits = topVectorKeys(index, ctx.vector, take);
    const best = new Map();
    for (const hit of hits) {
        const parsed = parseRecordKey(baseKeyOf(hit.key));
        if (parsed === undefined || !generic.has(parsed.kind))
            continue;
        const dedupe = `${parsed.kind}\u0000${parsed.id}`;
        const prior = best.get(dedupe);
        if (prior === undefined || hit.score > prior.score) {
            best.set(dedupe, { kind: parsed.kind, id: parsed.id, score: hit.score });
        }
    }
    return [...best.values()]
        .filter((entry) => entry.score >= HYBRID_MIN_SCORE)
        .sort((left, right) => right.score - left.score);
}
export function renderRecords(ctx) {
    const { deps, query, limit } = ctx;
    const records = deps.records;
    if (records === undefined)
        return [];
    const kinds = genericKinds(records);
    if (kinds.length === 0)
        return [];
    const perKind = Math.max(1, Math.min(limit, 4));
    const byKind = kinds.map((kind) => ({
        kind,
        rows: readKind(records, ctx, kind, perKind),
    }));
    const scored = recordVectorCandidates(ctx, new Set(kinds), Math.max(40, limit * 8));
    for (const bucket of byKind) {
        const taken = new Set(bucket.rows.map((body) => {
            const parsed = bodyOf(body);
            return idOf(parsed, bucket.kind, dateOf(parsed, ''));
        }));
        const room = Math.max(0, perKind - bucket.rows.length);
        if (room === 0)
            continue;
        const extra = [];
        for (const candidate of scored) {
            if (extra.length >= room)
                break;
            if (candidate.kind !== bucket.kind || taken.has(candidate.id))
                continue;
            const body = records.get(candidate.kind, candidate.id);
            if (body === undefined)
                continue;
            const parsed = bodyOf(body);
            extra.push({
                text: textOfRecord(candidate.kind, parsed),
                at: atOf(parsed, dateOf(parsed, '')),
                id: candidate.id,
            });
        }
        bucket.rows.push(...extra);
    }
    const diaryRow = byKind.find((row) => row.kind === 'diary');
    if (diaryRow !== undefined &&
        diaryRow.rows.length === 0 &&
        /日记|diary/i.test(query)) {
        const byDate = ctx.since !== undefined && ctx.until !== undefined;
        diaryRow.rows = records.list('diary', {
            limit: byDate ? Math.max(perKind, 30) : perKind,
            ...(byDate || ctx.since === undefined ? {} : { since: ctx.since }),
            ...(byDate || ctx.until === undefined ? {} : { until: ctx.until }),
            ...(rowScope(ctx) === undefined ? {} : { scope: rowScope(ctx) }),
            ...(ctx.oldest ? { oldest: true } : {}),
        });
    }
    const exactDate = query.match(/\d{4}-\d{2}-\d{2}/u)?.[0] ?? singleDay(ctx);
    if (exactDate !== undefined && /日记|diary/i.test(query)) {
        const exact = records.get('diary', `diary-${exactDate}`);
        const exactScope = exact === undefined ? '' : asText(exact['scope']);
        const wantedScope = rowScope(ctx);
        const visibleExact = exact !== undefined &&
            (wantedScope === undefined || exactScope === wantedScope);
        if (visibleExact && exact !== undefined && diaryRow !== undefined) {
            diaryRow.rows = [exact, ...diaryRow.rows];
        }
    }
    const merged = byKind
        .flatMap((row) => row.rows.map((body) => ({ body, kind: row.kind })))
        .filter((row) => {
        const body = bodyOf(row.body);
        const logical = logicalDateHit(row.kind, body, ctx);
        if (logical !== undefined)
            return logical;
        if (exactDate !== undefined && dateOf(body, '') === exactDate)
            return true;
        return inRange(atOf(body, dateOf(body, '')), ctx.since, ctx.until);
    });
    const diaryPriority = /日记|diary/i.test(query);
    merged.sort((left, right) => {
        if (diaryPriority && (left.kind === 'diary') !== (right.kind === 'diary')) {
            return left.kind === 'diary' ? -1 : 1;
        }
        const leftAt = atOf(bodyOf(left.body), dateOf(bodyOf(left.body), ''));
        const rightAt = atOf(bodyOf(right.body), dateOf(bodyOf(right.body), ''));
        return ctx.oldest ? leftAt.localeCompare(rightAt) : rightAt.localeCompare(leftAt);
    });
    return lineHits(ctx, merged.slice(0, limit).map((row) => {
        const body = bodyOf(row.body);
        const date = dateOf(body, ctx.until ?? '');
        const at = atOf(body, date);
        const text = textOfRecord(row.kind, body);
        const head = headerOf(row.kind, body, date);
        return {
            text: text === '' ? head : `${head}\n${text}`,
            at,
            id: idOf(body, row.kind, date),
            provenance: 'derived',
            ...(diaryPriority && row.kind === 'diary' ? { score: 1 } : {}),
        };
    }));
}
