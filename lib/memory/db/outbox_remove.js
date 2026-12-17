import { enqueueOutbox, ensureIndexOutbox } from './index_outbox.js';
import { deleteRecordFts } from './record_fts.js';
import { bumpDeletedRecord } from './records_rev.js';
import { deleteSummaryCues, deleteSummaryCuesOfKind, deleteSummaryKeys, deleteSummaryKeysOfKind } from '../summary_keys.js';
const REMOVE_BATCH = 500;
function dropFtsByRids(db, ridSubSql, params) {
    db.prepare(`DELETE FROM records_fts WHERE rowid IN (${ridSubSql})`).run(...params);
}
function numberish(raw) {
    if (typeof raw === 'number')
        return raw;
    if (typeof raw === 'bigint')
        return Number(raw);
    return 0;
}
function textish(raw) {
    return typeof raw === 'string' ? raw : '';
}
export function removeRecord(handle, kind, id) {
    const db = handle.db;
    ensureIndexOutbox(db);
    const row = db
        .prepare('SELECT rid, conversation_id, scope FROM records WHERE kind = ? AND id = ?')
        .get(kind, id);
    const rid = numberish(row?.['rid']);
    if (rid === 0)
        return false;
    let removed = false;
    handle.transact(() => {
        enqueueOutbox(db, {
            kind,
            recordId: id,
            op: 'delete',
            at: '',
            conversationId: textish(row?.['conversation_id']),
            scope: textish(row?.['scope']),
        });
        deleteRecordFts(db, rid);
        deleteSummaryKeys(db, kind, id);
        deleteSummaryCues(db, kind, id);
        removed = numberish(db.prepare('DELETE FROM records WHERE rid = ?').run(rid).changes) > 0;
        if (removed)
            bumpDeletedRecord(db, kind);
    });
    return removed;
}
export function removeRecordsNotIn(handle, kind, ids) {
    const db = handle.db;
    ensureIndexOutbox(db);
    if (ids.length === 0) {
        let removed = 0;
        handle.transact(() => {
            for (const row of db
                .prepare('SELECT id, conversation_id, scope FROM records WHERE kind = ?')
                .all(kind)) {
                enqueueOutbox(db, {
                    kind,
                    recordId: textish(row['id']),
                    op: 'delete',
                    at: '',
                    conversationId: textish(row['conversation_id']),
                    scope: textish(row['scope']),
                });
            }
            dropFtsByRids(db, 'SELECT rid FROM records WHERE kind = ?', [kind]);
            deleteSummaryKeysOfKind(db, kind);
            deleteSummaryCuesOfKind(db, kind);
            removed = numberish(db.prepare('DELETE FROM records WHERE kind = ?').run(kind).changes);
            if (removed > 0)
                bumpDeletedRecord(db, kind);
        });
        return removed;
    }
    let total = 0;
    for (let start = 0; start < ids.length; start += REMOVE_BATCH) {
        const batch = ids.slice(start, start + REMOVE_BATCH);
        const placeholders = batch.map(() => '?').join(',');
        const victimsSql = `SELECT id, conversation_id, scope FROM records WHERE kind = ? AND id NOT IN (${placeholders})`;
        const ridSubSql = `SELECT rid FROM records WHERE kind = ? AND id NOT IN (${placeholders})`;
        const recSql = `DELETE FROM records WHERE kind = ? AND id NOT IN (${placeholders})`;
        let removedNow = 0;
        handle.transact(() => {
            for (const row of db.prepare(victimsSql).all(kind, ...batch)) {
                enqueueOutbox(db, {
                    kind,
                    recordId: textish(row['id']),
                    op: 'delete',
                    at: '',
                    conversationId: textish(row['conversation_id']),
                    scope: textish(row['scope']),
                });
            }
            dropFtsByRids(db, ridSubSql, [kind, ...batch]);
            db.prepare(`DELETE FROM summary_keys_fts WHERE kind = ? AND id NOT IN (${placeholders})`).run(kind, ...batch);
            db.prepare(`DELETE FROM summary_cues_fts WHERE kind = ? AND id NOT IN (${placeholders})`).run(kind, ...batch);
            removedNow = numberish(db.prepare(recSql).run(kind, ...batch).changes);
            total += removedNow;
            if (removedNow > 0)
                bumpDeletedRecord(db, kind);
        });
    }
    return total;
}
