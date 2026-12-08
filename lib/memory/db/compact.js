import { existsSync, statSync } from 'node:fs';
const WAL_FLOOR = 8 * 1024 * 1024;
const FREE_FLOOR = 16 * 1024 * 1024;
const FREE_RATIO = 0.12;
function fileSize(path) {
    try {
        return existsSync(path) ? statSync(path).size : 0;
    }
    catch {
        return 0;
    }
}
function pragma(db, sql) {
    try {
        const row = db.db.prepare(sql).get();
        const value = row?.[Object.keys(row ?? {})[0] ?? ''] ?? row?.['value'];
        return typeof value === 'number' ? value : typeof value === 'bigint' ? Number(value) : 0;
    }
    catch {
        return 0;
    }
}
export function spaceOf(handle) {
    const pageSize = pragma(handle, 'PRAGMA page_size');
    const pageCount = pragma(handle, 'PRAGMA page_count');
    const freePages = pragma(handle, 'PRAGMA freelist_count');
    return {
        dbBytes: fileSize(handle.path),
        walBytes: fileSize(`${handle.path}-wal`),
        pageSize,
        pageCount,
        freePages,
        freeBytes: pageSize * freePages,
    };
}
export function compactNeed(space, force = false) {
    if (force || (space.freeBytes >= FREE_FLOOR && space.freeBytes >= space.dbBytes * FREE_RATIO))
        return 'vacuum';
    if (space.walBytes >= WAL_FLOOR)
        return 'checkpoint';
    return 'none';
}
export function vacuumRequested(handle) {
    try {
        return handle.db.prepare('SELECT value FROM meta WHERE key = ?').get('db:vacuum_needed') !== undefined;
    }
    catch {
        return false;
    }
}
function clearVacuumRequest(handle) {
    try {
        handle.db.prepare("DELETE FROM meta WHERE key = 'db:vacuum_needed'").run();
    }
    catch {
    }
}
export function compactDb(handle, options = {}) {
    const before = spaceOf(handle);
    const action = compactNeed(before, options.force === true || vacuumRequested(handle));
    if (action === 'none')
        return { action, before, after: before };
    let error;
    try {
        handle.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
        if (action === 'vacuum') {
            handle.db.exec('VACUUM');
            handle.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
            clearVacuumRequest(handle);
        }
    }
    catch (reason) {
        error = reason instanceof Error ? reason.message : String(reason);
    }
    const after = spaceOf(handle);
    return { action, before, after, ...(error === undefined ? {} : { error }) };
}
