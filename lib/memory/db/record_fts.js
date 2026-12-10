import { tokenFields } from './text.js';
export function writeRecordFts(db, rid, text) {
    const { bg, ug } = tokenFields(text);
    db.prepare('INSERT OR REPLACE INTO records_fts (rowid, rid, bg, ug) VALUES (?, ?, ?, ?)').run(rid, rid, bg, ug);
}
export function deleteRecordFts(db, rid) {
    db.prepare('DELETE FROM records_fts WHERE rowid = ?').run(rid);
}
export function deleteRecordFtsRows(db, rids) {
    if (rids.length === 0)
        return;
    const marks = rids.map(() => '?').join(',');
    db.prepare(`DELETE FROM records_fts WHERE rowid IN (${marks})`).run(...rids);
}
