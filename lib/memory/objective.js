import { scopeOf } from '../core/scope.js';
const KIND = 'objective';
function emptyLog(now) {
    return {
        append(input) {
            return {
                id: '',
                at: input.at ?? now().toISOString(),
                kind: input.kind,
                text: input.text,
                source: input.source,
                ...(input.meta === undefined ? {} : { meta: input.meta }),
            };
        },
        readRecent: () => [],
        readPage: () => [],
        count: () => 0, total: () => ({ months: 0, count: 0, firstAt: '', lastAt: '' }),
        verify: () => [],
    };
}
export function createObjectiveLog(db, options = {}) {
    const now = options.now ?? (() => new Date());
    const defaultScope = options.scope;
    if (db === undefined)
        return emptyLog(now);
    return {
        append(input) {
            const at = input.at ?? now().toISOString();
            const record = {
                id: `o-${at.replace(/[-:.TZ]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 8)}`,
                at,
                kind: input.kind,
                text: input.text,
                source: input.source,
                ...(input.meta === undefined ? {} : { meta: input.meta }),
            };
            db.put({ kind: KIND, id: record.id, at, body: record, scope: scopeOf(input.scope ?? defaultScope) });
            return record;
        },
        readRecent(limit, scope) {
            if (limit <= 0)
                return [];
            const target = scope ?? defaultScope;
            return db.list(KIND, { limit, ...(target === undefined ? {} : { scope: target }) }).reverse();
        },
        readPage(offset, limit, scope) {
            if (limit <= 0)
                return [];
            const target = scope ?? defaultScope;
            return db.list(KIND, {
                limit,
                offset: Math.max(0, offset),
                ...(target === undefined ? {} : { scope: target }),
            });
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
