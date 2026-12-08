import { createRecordPool } from './db/pool.js';
export const TERM_PREF_TTL_DAYS = 7;
export function createTermPrefStore(db) {
    const pool = createRecordPool(db, {
        kind: 'term_pref',
        idOf: (row) => row.at,
        atOf: (row) => row.at,
    });
    const live = db !== undefined;
    return {
        current(now = new Date()) {
            const all = pool.all();
            const latest = all.length === 0 ? undefined : [...all].sort((a, b) => b.at.localeCompare(a.at))[0];
            if (latest === undefined)
                return undefined;
            const ageMs = now.getTime() - Date.parse(latest.at);
            return Number.isFinite(ageMs) && ageMs <= TERM_PREF_TTL_DAYS * 24 * 60 * 60 * 1000 ? latest : undefined;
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
