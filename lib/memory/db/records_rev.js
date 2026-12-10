const DDL = `CREATE TABLE IF NOT EXISTS records_rev (
  kind TEXT PRIMARY KEY,
  rev INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT ''
)`;
const STATEMENTS = new WeakMap();
const ENSURED = new WeakSet();
export function ensureRecordRev(db) {
    if (ENSURED.has(db))
        return;
    db.exec(DDL);
    ENSURED.add(db);
}
function statementsOf(db) {
    const cached = STATEMENTS.get(db);
    if (cached !== undefined)
        return cached;
    ensureRecordRev(db);
    const fresh = {
        bump: db.prepare(`INSERT INTO records_rev (kind, rev, updated_at) VALUES (?, 1, ?)
       ON CONFLICT(kind) DO UPDATE SET rev = records_rev.rev + 1, updated_at = excluded.updated_at`),
        one: db.prepare('SELECT rev FROM records_rev WHERE kind = ?'),
        some: db.prepare('SELECT COALESCE(max(rev), 0) AS rev FROM records_rev WHERE kind IN (SELECT value FROM json_each(?))'),
    };
    STATEMENTS.set(db, fresh);
    return fresh;
}
function numberish(raw) {
    if (typeof raw === 'number')
        return raw;
    if (typeof raw === 'bigint')
        return Number(raw);
    return 0;
}
function isoNow() {
    return new Date().toISOString();
}
export function bumpRecordRev(db, kind) {
    statementsOf(db).bump.run(kind, isoNow());
}
export const OBJECT_KEYWORD_REV = '#object-keyword';
export function bumpDeletedRecord(db, kind) {
    bumpRecordRev(db, kind);
    bumpRecordRev(db, OBJECT_KEYWORD_REV);
}
export function recordRev(db, kind) {
    const row = statementsOf(db).one.get(kind);
    return numberish(row?.['rev']);
}
export function recordRevOf(db, kinds) {
    if (kinds.length === 0)
        return 0;
    const row = statementsOf(db).some.get(JSON.stringify(kinds));
    return numberish(row?.['rev']);
}
export function recordRevOutside(db, excluded) {
    const row = db
        .prepare(`SELECT COALESCE(max(rev), 0) AS rev FROM records_rev
       WHERE kind NOT IN (SELECT value FROM json_each(?))`)
        .get(JSON.stringify(excluded));
    return numberish(row?.['rev']);
}
