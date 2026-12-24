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
export const ORPHAN_FTS_KIND = 'orphan';
const SWEEP_BATCH = 500;
const SWEEP_LIMIT = 2000;
export function sweepRedundantRecordFts(db, options) {
    const limit = Number.isFinite(options.limit) ? Math.max(1, Math.floor(options.limit)) : SWEEP_LIMIT;
    const marks = options.kinds.map(() => '?').join(', ');
    const redundant = options.kinds.length === 0
        ? 'NOT EXISTS (SELECT 1 FROM records r WHERE r.rid = f.rowid)'
        : `(NOT EXISTS (SELECT 1 FROM records r WHERE r.rid = f.rowid)
          OR EXISTS (SELECT 1 FROM records r WHERE r.rid = f.rowid AND r.kind IN (${marks})))`;
    const args = options.kinds.length === 0 ? [] : [...options.kinds];
    try {
        const victims = db
            .prepare(`SELECT f.rowid AS rowid FROM records_fts f WHERE ${redundant} LIMIT ?`)
            .all(...args, limit)
            .map((row) => Number(row['rowid']));
        if (victims.length === 0)
            return { removed: 0, remaining: 0, kinds: [] };
        const victimMarks = victims.map(() => '?').join(', ');
        const kinds = db
            .prepare(`SELECT coalesce(r.kind, '${ORPHAN_FTS_KIND}') AS kind, count(*) AS c
           FROM records_fts f LEFT JOIN records r ON r.rid = f.rowid
          WHERE f.rowid IN (${victimMarks}) GROUP BY 1 ORDER BY c DESC`)
            .all(...victims)
            .map((row) => ({ kind: String(row['kind']), rows: Number(row['c']) }));
        for (let at = 0; at < victims.length; at += SWEEP_BATCH) {
            deleteRecordFtsRows(db, victims.slice(at, at + SWEEP_BATCH));
        }
        const remaining = Number(db.prepare(`SELECT count(*) AS c FROM records_fts f WHERE ${redundant}`).get(...args)?.['c'] ?? 0);
        return { removed: victims.length, remaining, kinds };
    }
    catch (error) {
        return {
            removed: 0,
            remaining: 0,
            kinds: [],
            error: error instanceof Error ? error.message : String(error),
        };
    }
}
