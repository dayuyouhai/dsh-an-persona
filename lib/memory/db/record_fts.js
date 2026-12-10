import { tokenFields } from './text.js';
const MAP_DDL = `CREATE TABLE IF NOT EXISTS records_fts_ids (
  rid INTEGER PRIMARY KEY,
  fts_rowid INTEGER NOT NULL
)`;
const STATEMENTS = new WeakMap();
const READY = new WeakSet();
export function ensureRecordFtsMap(db) {
    db.exec(MAP_DDL);
}
function statementsOf(db) {
    ensureRecordFtsMap(db);
    const cached = STATEMENTS.get(db);
    if (cached !== undefined)
        return cached;
    const fresh = {
        mapGet: db.prepare('SELECT fts_rowid FROM records_fts_ids WHERE rid = ?'),
        mapPut: db.prepare('INSERT OR REPLACE INTO records_fts_ids (rid, fts_rowid) VALUES (?, ?)'),
        mapDelete: db.prepare('DELETE FROM records_fts_ids WHERE rid = ?'),
        removeByRid: db.prepare('DELETE FROM records_fts WHERE rid = ?'),
        removeByRowid: db.prepare('DELETE FROM records_fts WHERE rowid = ?'),
        insert: db.prepare('INSERT INTO records_fts (rid, bg, ug) VALUES (?, ?, ?)'),
    };
    STATEMENTS.set(db, fresh);
    return fresh;
}
function countOf(db, sql) {
    const raw = db.prepare(sql).get()?.['c'];
    return typeof raw === 'number' ? raw : Number(raw ?? 0);
}
export function syncRecordFtsMap(db) {
    if (READY.has(db))
        return true;
    statementsOf(db);
    const fts = countOf(db, 'SELECT count(*) AS c FROM records_fts');
    if (fts === 0) {
        READY.add(db);
        return true;
    }
    if (countOf(db, 'SELECT count(*) AS c FROM records_fts_ids') === fts) {
        READY.add(db);
        return true;
    }
    try {
        db.exec('BEGIN');
    }
    catch {
        return false;
    }
    try {
        db.exec('DELETE FROM records_fts_ids');
        db.exec('INSERT INTO records_fts_ids (rid, fts_rowid) SELECT rid, rowid FROM records_fts');
        db.exec('COMMIT');
        READY.add(db);
        return true;
    }
    catch {
        try {
            db.exec('ROLLBACK');
        }
        catch {
        }
        return false;
    }
}
export function invalidateRecordFtsMap(db) {
    db.exec('DELETE FROM records_fts_ids');
    READY.delete(db);
}
export function writeRecordFts(db, rid, text) {
    syncRecordFtsMap(db);
    const statements = statementsOf(db);
    const { bg, ug } = tokenFields(text);
    const hit = statements.mapGet.get(rid);
    if (hit !== undefined)
        statements.removeByRowid.run(Number(hit['fts_rowid']));
    else
        statements.removeByRid.run(rid);
    const info = statements.insert.run(rid, bg, ug);
    statements.mapPut.run(rid, Number(info.lastInsertRowid));
}
export function deleteRecordFts(db, rid) {
    syncRecordFtsMap(db);
    const statements = statementsOf(db);
    const hit = statements.mapGet.get(rid);
    if (hit !== undefined)
        statements.removeByRowid.run(Number(hit['fts_rowid']));
    else
        statements.removeByRid.run(rid);
    statements.mapDelete.run(rid);
}
