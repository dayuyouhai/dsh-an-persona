import { createRecordPool } from './db/pool.js';
function createPool(db, kind) {
    return createRecordPool(db, {
        kind,
        idOf: (row) => row.at,
        atOf: (row) => row.at,
    });
}
export function createTermPrefStore(db) {
    const pool = createPool(db, 'term_pref');
    const live = db !== undefined;
    return {
        current() {
            const all = pool.all();
            if (all.length === 0)
                return undefined;
            return [...all].sort((a, b) => b.at.localeCompare(a.at))[0];
        },
        set(text, now = new Date()) {
            if (!live)
                return undefined;
            const body = text.trim().slice(0, 8);
            if (body === '')
                return undefined;
            const entry = { text: body, at: now.toISOString() };
            pool.put(entry);
            return entry;
        },
        clear() {
            pool.replace([]);
        },
    };
}
export function createTermHeardStore(db) {
    const pool = createPool(db, 'term_heard');
    const live = db !== undefined;
    return {
        latest() {
            const all = pool.all();
            if (all.length === 0)
                return undefined;
            return [...all].sort((a, b) => b.at.localeCompare(a.at))[0];
        },
        note(text, now = new Date()) {
            if (!live)
                return undefined;
            const body = text.trim().slice(0, 8);
            if (body === '')
                return undefined;
            const entry = { text: body, at: now.toISOString() };
            pool.put(entry);
            return entry;
        },
    };
}
