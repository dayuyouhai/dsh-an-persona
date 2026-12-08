import { createRecordPool } from './db/pool.js';
export const MAX_GROWTH = 12;
export function mergeGrowth(list, input, now = new Date().toISOString()) {
    const text = input.text.trim();
    if (text === '')
        return list;
    const stored = text.slice(0, 40);
    if (list.some((entry) => entry.text === stored))
        return list;
    const entry = {
        text: stored,
        why: input.why.trim().slice(0, 40),
        firstAt: input.firstAt ?? now,
        appliedAt: now,
        ...(input.refs === undefined || input.refs.length === 0 ? {} : { refs: input.refs.slice(-5) }),
        ...(input.source === undefined ? {} : { source: input.source }),
    };
    const next = [...list, entry];
    if (next.length <= MAX_GROWTH)
        return next;
    const doomed = [...next].sort((left, right) => left.appliedAt.localeCompare(right.appliedAt))[0];
    return doomed === undefined ? next : next.filter((item) => item !== doomed);
}
export function growthLine(list, limit = 100) {
    const recent = [...list].sort((left, right) => right.appliedAt.localeCompare(left.appliedAt));
    const picked = [];
    let used = 0;
    for (const entry of recent) {
        const cost = entry.text.length + (picked.length === 0 ? 0 : 1);
        if (used + cost > limit)
            break;
        picked.push(entry.text);
        used += cost;
    }
    if (picked.length === 0)
        return '';
    return `【我自己成长出来的性格】${picked.join('；')}。它排在设定之后：与设定冲突时以设定为准，设定没写到的地方按它走。`;
}
export function createGrowthRuntime(db) {
    const pool = createRecordPool(db, {
        kind: 'growth',
        idOf: (row) => row.text,
        atOf: (row) => row.appliedAt,
    });
    const snapPool = createRecordPool(db, {
        kind: 'growth_snapshot',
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
    const snapshot = (reason, entries, scope = 'full') => {
        const version = nextVersion();
        snapPool.put({ version, at: new Date().toISOString(), reason, scope, entries });
        return version;
    };
    if (db === undefined) {
        return {
            read: () => [],
            write: () => { },
            add: () => ({ ok: false, error: 'no-db' }),
            line: () => '',
            remove: () => ({ ok: false, error: 'no-db' }),
            rollback: () => ({ ok: false, error: 'no-db' }),
            snapshots: () => [],
        };
    }
    const write = (list) => {
        if (!sameTextSet(pool.all(), list))
            snapshot('write', pool.all());
        pool.replace(list);
    };
    return {
        read: () => pool.all(),
        write,
        add(input) {
            const text = input.text.trim();
            if (text === '')
                return { ok: false, error: 'empty' };
            if (pool.all().some((entry) => entry.text === text.slice(0, 40)))
                return { ok: true };
            write(mergeGrowth(pool.all(), input, new Date().toISOString()));
            return { ok: true };
        },
        line: () => growthLine(pool.all()),
        remove(text) {
            const targetText = text.trim();
            if (targetText === '')
                return { ok: false, error: 'empty' };
            const doomed = pool.all().find((entry) => entry.text === targetText);
            if (doomed === undefined)
                return { ok: false, error: 'not-found' };
            snapshot('remove', [doomed], 'removed');
            pool.remove(targetText);
            return { ok: true };
        },
        rollback(version) {
            const target = snapPool.get(String(version));
            if (target === undefined)
                return { ok: false, error: 'no-snapshot' };
            const current = pool.all();
            if (target.scope === 'removed') {
                const have = new Set(current.map((entry) => entry.text));
                const restored = target.entries.filter((entry) => !have.has(entry.text));
                if (restored.length === 0)
                    return { ok: true, version: target.version, entries: current };
                snapshot('rollback', current);
                const merged = [...current, ...restored];
                pool.replace(merged);
                return { ok: true, version: target.version, entries: pool.all() };
            }
            snapshot('rollback', current);
            pool.replace(target.entries);
            return { ok: true, version: target.version, entries: target.entries };
        },
        snapshots: () => snapPool
            .all()
            .map((snap) => ({
            version: snap.version,
            at: snap.at,
            reason: snap.reason,
            scope: snap.scope === 'removed' ? 'removed' : 'full',
            count: snap.entries.length,
            entries: snap.entries.map((entry) => ({ text: entry.text, why: entry.why })),
        }))
            .sort((left, right) => right.version - left.version),
    };
}
