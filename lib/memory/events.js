import { scopeOf } from '../core/scope.js';
export const DEFAULT_WHO = 'u-1';
export const DEFAULT_WEIGHT = 3;
export function clampWeight(raw) {
    if (typeof raw !== 'number' || !Number.isFinite(raw))
        return DEFAULT_WEIGHT;
    return Math.max(1, Math.min(5, Math.round(raw)));
}
const ALIASES = {
    爸爸: '爸',
    父亲: '爸',
    老爸: '爸',
    老爹: '爹',
    老子: '爹',
    闺女: '女儿',
    乖女儿: '女儿',
    死太妹: '太妹',
    名字: '称呼',
    叫法: '称呼',
};
export const ENTITY_TERMS = [
    '爸',
    '爹',
    '女儿',
    '称呼',
    '臭鱼',
    '臭驴',
    '猪头',
    '太妹',
    '记忆',
    '删除',
    '忘记',
];
export function canonicalEntity(raw) {
    const trimmed = raw.trim();
    if (trimmed === '')
        return '';
    return ALIASES[trimmed] ?? trimmed;
}
export function aliasQueries(raw) {
    const trimmed = raw.trim();
    if (trimmed === '')
        return [];
    const canonical = canonicalEntity(trimmed);
    const out = new Set([trimmed, canonical]);
    for (const [alias, target] of Object.entries(ALIASES)) {
        if (target === canonical)
            out.add(alias);
    }
    return [...out];
}
const KIND = 'event';
function firstSameTitleId(db, scope, title) {
    if (title === '')
        return undefined;
    const rows = db.query(`SELECT id, json_extract(body, '$.repeatOf') AS repeatOf
     FROM records
     WHERE kind = ? AND scope = ? AND json_extract(body, '$.title') = ?
     ORDER BY at ASC
     LIMIT 1`, [KIND, scope, title]);
    const row = rows[0];
    if (row === undefined || typeof row.id !== 'string' || row.id === '')
        return undefined;
    return typeof row.repeatOf === 'string' && row.repeatOf !== '' ? row.repeatOf : row.id;
}
const MAX_ROWS = 200_000;
function emptyLog(now) {
    return {
        append(input) {
            return {
                id: '',
                who: input.who ?? DEFAULT_WHO,
                at: input.at ?? now().toISOString(),
                from: input.from,
                to: input.to,
                title: input.title,
                what: input.what,
                entities: [...new Set(input.entities.map(canonicalEntity).filter((name) => name !== ''))],
                stance: input.stance ?? '',
                turns: input.turns,
                weight: clampWeight(input.weight),
                source: input.source,
                ...(input.chatIds === undefined ? {} : { chatIds: [...input.chatIds] }),
            };
        },
        all: () => [],
        repeatCounts: () => new Map(),
        byIds: () => new Map(),
        readRecent: () => [],
        count: () => 0,
        total: () => ({ months: 0, count: 0, firstAt: '', lastAt: '' }),
        verify: () => [],
    };
}
export function createEventLog(db, options = {}) {
    const now = options.now ?? (() => new Date());
    const defaultScope = options.scope;
    if (db === undefined)
        return emptyLog(now);
    return {
        append(input) {
            const at = input.at ?? now().toISOString();
            const record = {
                id: `e-${at.replace(/[-:.TZ]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 8)}`,
                who: input.who ?? DEFAULT_WHO,
                at,
                from: input.from,
                to: input.to,
                title: input.title,
                what: input.what,
                entities: [...new Set(input.entities.map(canonicalEntity).filter((name) => name !== ''))],
                stance: input.stance ?? '',
                turns: input.turns,
                weight: clampWeight(input.weight),
                source: input.source,
                ...(input.chatIds === undefined ? {} : { chatIds: [...new Set(input.chatIds.filter((id) => id.trim() !== ''))] }),
                ...(input.repeatOf === undefined || input.repeatOf === '' ? {} : { repeatOf: input.repeatOf }),
            };
            const scope = scopeOf(input.scope ?? defaultScope);
            const repeatOf = record.repeatOf ?? firstSameTitleId(db, scope, record.title.trim());
            db.put({
                kind: KIND,
                id: record.id,
                at,
                body: repeatOf === undefined ? record : { ...record, repeatOf },
                scope,
            });
            return repeatOf === undefined ? record : { ...record, repeatOf };
        },
        all(scope) {
            const target = scope ?? defaultScope;
            const rows = db.list(KIND, { all: true, oldest: true, ...(target === undefined ? {} : { scope: target }) });
            return rows.length > MAX_ROWS ? rows.slice(rows.length - MAX_ROWS) : rows;
        },
        repeatCounts(ids) {
            if (ids.length === 0)
                return new Map();
            const unique = [...new Set(ids.filter((id) => id.trim() !== ''))];
            if (unique.length === 0)
                return new Map();
            const marks = unique.map(() => '?').join(',');
            const rows = db.query(`SELECT json_extract(body, '$.repeatOf') AS target, count(*) AS c
         FROM records
         WHERE kind = ? AND json_extract(body, '$.repeatOf') IN (${marks})
         GROUP BY target`, [KIND, ...unique]);
            const out = new Map();
            for (const row of rows) {
                if (typeof row.target === 'string' && row.target !== '' && typeof row.c === 'number') {
                    out.set(row.target, row.c);
                }
            }
            return out;
        },
        byIds(ids) {
            const out = new Map();
            for (const id of new Set(ids)) {
                if (id.trim() === '')
                    continue;
                const event = db.get(KIND, id);
                if (event !== undefined)
                    out.set(id, event);
            }
            return out;
        },
        readRecent(limit, scope) {
            if (limit <= 0)
                return [];
            const target = scope ?? defaultScope;
            return db.list(KIND, { limit, ...(target === undefined ? {} : { scope: target }) }).reverse();
        },
        count(scope) {
            return db.count(KIND, scope ?? defaultScope);
        },
        total() {
            const rows = db.query(`SELECT count(*) AS c, count(DISTINCT substr(at, 1, 7)) AS m,
                min(at) AS first, max(at) AS last
         FROM records WHERE kind = ?`, [KIND]);
            const row = rows[0];
            return {
                months: typeof row?.m === 'number' ? row.m : 0,
                count: typeof row?.c === 'number' ? row.c : 0,
                firstAt: typeof row?.first === 'string' ? row.first : '',
                lastAt: typeof row?.last === 'string' ? row.last : '',
            };
        },
        verify() {
            const rows = db.query(`SELECT (SELECT count(*) FROM records WHERE kind = ?) AS total,
                (SELECT count(*) FROM records_fts JOIN records r ON r.rid = records_fts.rid
                 WHERE r.kind = ?) AS indexed`, [KIND, KIND]);
            const row = rows[0];
            const total = typeof row?.total === 'number' ? row.total : 0;
            const indexed = typeof row?.indexed === 'number' ? row.indexed : 0;
            return total === indexed ? [] : [`索引 ${indexed} / 记录 ${total}`];
        },
    };
}
export function createEventCache(log) {
    let cache = log.all();
    const read = (() => {
        if (log.count() !== cache.length)
            cache = log.all();
        return cache;
    });
    read.refresh = () => {
        cache = log.all();
    };
    return read;
}
