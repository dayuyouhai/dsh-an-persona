const DDL = `CREATE TABLE IF NOT EXISTS vector_scope_state (
  scope TEXT PRIMARY KEY,
  seen_rev INTEGER NOT NULL DEFAULT 0,
  tail_rid INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT ''
)`;
const ENSURED = new WeakSet();
export function ensureScopeState(db) {
    if (ENSURED.has(db))
        return;
    db.exec(DDL);
    ENSURED.add(db);
}
function numberish(raw) {
    if (typeof raw === 'number')
        return raw;
    if (typeof raw === 'bigint')
        return Number(raw);
    return 0;
}
export function readScopeState(handle, scope) {
    const db = handle.db;
    ensureScopeState(db);
    const row = db
        .prepare('SELECT seen_rev, tail_rid, points FROM vector_scope_state WHERE scope = ?')
        .get(scope);
    if (row === undefined)
        return undefined;
    return {
        seenRev: numberish(row['seen_rev']),
        tailRid: numberish(row['tail_rid']),
        points: numberish(row['points']),
    };
}
export function writeScopeState(handle, scope, state) {
    const db = handle.db;
    ensureScopeState(db);
    db.prepare(`INSERT INTO vector_scope_state (scope, seen_rev, tail_rid, points, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(scope) DO UPDATE SET
       seen_rev = excluded.seen_rev, tail_rid = excluded.tail_rid,
       points = excluded.points, updated_at = excluded.updated_at`).run(scope, state.seenRev, state.tailRid, state.points, new Date().toISOString());
}
export function clearScopeState(handle, scope) {
    const db = handle.db;
    ensureScopeState(db);
    db.prepare('DELETE FROM vector_scope_state WHERE scope = ?').run(scope);
}
export function scopeNeedsSync(check) {
    if (!check.intact)
        return true;
    if (check.rev === undefined)
        return true;
    return check.state === undefined || check.state.seenRev !== check.rev;
}
