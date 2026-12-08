import { createRecordPool } from './db/pool.js';
function normalize(row, now) {
    const text = typeof row.text === 'string' ? row.text.trim() : '';
    if (text === '')
        return undefined;
    if (row.status === 'observing' || row.status === 'rejected') {
        return {
            text,
            why: typeof row.why === 'string' ? row.why : '',
            firstAt: typeof row.firstAt === 'string' ? row.firstAt : now,
            lastAt: typeof row.lastAt === 'string' ? row.lastAt : now,
            refs: Array.isArray(row.refs)
                ? row.refs.filter((ref) => typeof ref === 'string')
                : [],
            status: row.status,
            ...(typeof row.decidedAt === 'string' ? { decidedAt: row.decidedAt } : {}),
        };
    }
    if (typeof row.appliedAt === 'string' && row.appliedAt !== '')
        return undefined;
    const reasons = Array.isArray(row.reasons)
        ? row.reasons.filter((reason) => typeof reason === 'string')
        : [];
    return {
        text,
        why: reasons[reasons.length - 1] ?? '',
        firstAt: typeof row.firstAt === 'string' ? row.firstAt : now,
        lastAt: typeof row.lastAt === 'string' ? row.lastAt : now,
        refs: [],
        status: 'observing',
    };
}
export function createDriftStore(db) {
    const pool = createRecordPool(db, {
        kind: 'drift',
        idOf: (row) => row.text ?? '',
        atOf: (row) => row.lastAt ?? row.firstAt ?? '',
    });
    const now = new Date().toISOString();
    return {
        read: () => pool
            .all()
            .map((row) => normalize(row, now))
            .filter((row) => row !== undefined),
        write: (list) => pool.replace(list),
    };
}
