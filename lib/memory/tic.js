import { createRecordPool } from './db/pool.js';
import { MAX_TIC_TEXT, MAX_TIC_WHEN, MAX_TICS, TIC_LINE_LIMIT, TIC_LINE_MAX, } from '../core/tic.js';
export function mergeTic(list, input, now = new Date().toISOString()) {
    const text = input.text.trim().slice(0, MAX_TIC_TEXT);
    if (text === '')
        return list;
    if (list.some((entry) => entry.text === text))
        return list;
    const entry = {
        text,
        when: input.when.trim().slice(0, MAX_TIC_WHEN),
        source: input.source,
        learnedAt: now,
        origin: input.origin,
    };
    const next = [...list, entry];
    if (next.length <= MAX_TICS)
        return next;
    const doomed = [...next].sort((left, right) => left.learnedAt.localeCompare(right.learnedAt))[0];
    return doomed === undefined ? next : next.filter((item) => item !== doomed);
}
export function ticLine(list, limit = TIC_LINE_LIMIT, max = TIC_LINE_MAX) {
    const recent = [...list].sort((left, right) => right.learnedAt.localeCompare(left.learnedAt));
    const picked = [];
    let used = 0;
    for (const entry of recent) {
        if (picked.length >= max)
            break;
        const phrase = entry.when === '' ? `「${entry.text}」` : `「${entry.text}」（${entry.when}）`;
        const cost = phrase.length + (picked.length === 0 ? 0 : 1);
        if (used + cost > limit)
            break;
        picked.push(phrase);
        used += cost;
    }
    if (picked.length === 0)
        return '';
    return `【我学到的口头禅】${picked.join('；')}。`;
}
export function createTicRuntime(db) {
    const pool = createRecordPool(db, {
        kind: 'tic',
        idOf: (row) => row.text,
        atOf: (row) => row.learnedAt,
    });
    const snapPool = createRecordPool(db, {
        kind: 'tic_snapshot',
        idOf: (row) => String(row.version),
        atOf: (row) => row.at,
    });
    const sameTextSet = (left, right) => {
        if (left.length !== right.length)
            return false;
        const set = new Set(left.map((entry) => entry.text));
        return right.every((entry) => set.has(entry.text));
    };
    const nextVersion = () => {
        const versions = snapPool.all().map((snap) => snap.version).filter((value) => Number.isFinite(value));
        return versions.length === 0 ? 1 : Math.max(...versions) + 1;
    };
    const snapshot = (reason) => {
        const version = nextVersion();
        snapPool.put({ version, at: new Date().toISOString(), reason, entries: pool.all() });
        return version;
    };
    if (db === undefined) {
        return {
            read: () => [],
            line: () => '',
            add: () => ({ ok: false, error: 'no-db' }),
            remove: () => ({ ok: false, error: 'no-db' }),
            rollback: () => ({ ok: false, error: 'no-db' }),
            snapshots: () => [],
        };
    }
    return {
        read: () => pool.all(),
        line: () => ticLine(pool.all()),
        add(input) {
            const text = input.text.trim().slice(0, MAX_TIC_TEXT);
            if (text === '')
                return { ok: false, error: 'empty' };
            if (pool.all().some((entry) => entry.text === text)) {
                return { ok: false, error: 'duplicate' };
            }
            const before = pool.all();
            const next = mergeTic(before, { ...input, text }, new Date().toISOString());
            if (!sameTextSet(before, next))
                snapshot('learn');
            pool.replace(next);
            const entry = next.find((item) => item.text === text);
            return entry === undefined ? { ok: false, error: 'not-added' } : { ok: true, entry };
        },
        remove(text) {
            const target = text.trim();
            if (target === '')
                return { ok: false, error: 'empty' };
            if (!pool.all().some((entry) => entry.text === target))
                return { ok: false, error: 'not-found' };
            snapshot('remove');
            pool.remove(target);
            return { ok: true };
        },
        rollback(version) {
            const target = snapPool.get(String(version));
            if (target === undefined)
                return { ok: false, error: 'no-snapshot' };
            snapshot('rollback');
            pool.replace(target.entries);
            return { ok: true, version: target.version, entries: target.entries };
        },
        snapshots: () => snapPool
            .all()
            .map((snap) => ({
            version: snap.version,
            at: snap.at,
            reason: snap.reason,
            count: snap.entries.length,
            entries: snap.entries.map((entry) => ({ text: entry.text, when: entry.when })),
        }))
            .sort((left, right) => right.version - left.version),
    };
}
