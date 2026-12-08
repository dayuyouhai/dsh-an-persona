import { createRecordPool } from './db/pool.js';
import { impressionId } from './people_belief.js';
export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
export function draftId(text) {
    return impressionId('draft', text);
}
function emptyStore() {
    return {
        all: () => [],
        propose: () => [],
        markAsked: () => 0,
        remove: () => { },
        prune: () => 0,
    };
}
export function createTodoDraftStore(db) {
    if (db === undefined)
        return emptyStore();
    const pool = createRecordPool(db, {
        kind: 'todo_draft',
        idOf: (row) => row.id,
        atOf: (row) => row.at,
    });
    const alive = (rows, now) => rows.filter((row) => {
        const at = Date.parse(row.at);
        return Number.isNaN(at) || now - at < DRAFT_TTL_MS;
    });
    return {
        all(now = Date.now()) {
            return alive(pool.all(), now);
        },
        propose(entries, now = Date.now()) {
            const stamp = new Date(now).toISOString();
            let rows = alive(pool.all(), now);
            for (const entry of entries) {
                const text = entry.text.trim();
                if (text === '')
                    continue;
                const id = draftId(text);
                const existing = rows.find((row) => row.id === id);
                const next = {
                    id,
                    text,
                    at: existing?.at ?? stamp,
                    ...(entry.at === undefined ? (existing?.dueAt === undefined ? {} : { dueAt: existing.dueAt }) : { dueAt: entry.at }),
                    ...(existing?.askedAt === undefined ? {} : { askedAt: existing.askedAt }),
                    ...(entry.why === undefined ? (existing?.why === undefined ? {} : { why: existing.why }) : { why: entry.why }),
                    ...(entry.quote === undefined ? (existing?.quote === undefined ? {} : { quote: existing.quote }) : { quote: entry.quote }),
                    ...(entry.action === undefined ? (existing?.action === undefined ? {} : { action: existing.action }) : { action: entry.action }),
                    ...(entry.done === undefined ? (existing?.done === undefined ? {} : { done: existing.done }) : { done: entry.done }),
                };
                if (existing === undefined)
                    rows = [...rows, next];
                else
                    rows = rows.map((row) => (row.id === id ? next : row));
            }
            pool.replace(rows);
            return rows;
        },
        markAsked(ids, now = Date.now()) {
            const targets = new Set(ids.filter((id) => id !== ''));
            if (targets.size === 0)
                return 0;
            const stamp = new Date(now).toISOString();
            const rows = pool.all();
            let changed = 0;
            const next = rows.map((row) => {
                if (!targets.has(row.id) || row.askedAt !== undefined)
                    return row;
                changed += 1;
                return { ...row, askedAt: stamp };
            });
            if (changed > 0)
                pool.replace(next);
            return changed;
        },
        remove(ids) {
            for (const id of ids)
                if (id !== '')
                    pool.remove(id);
        },
        prune(now = Date.now()) {
            const rows = pool.all();
            const keep = alive(rows, now);
            const dropped = rows.length - keep.length;
            if (dropped > 0)
                pool.replace(keep);
            return dropped;
        },
    };
}
