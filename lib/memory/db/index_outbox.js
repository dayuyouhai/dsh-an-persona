import { applyRecordLayers, chatTextOfBody, recordTextOf, rebuildEpisodes } from './memory_layers.js';
import { deleteChunkFts } from './chunk_store.js';
import { enqueueVectorChanges, vectorKeyOfChunk } from './vector_outbox.js';
import { bumpRecordRev } from './records_rev.js';
import { deleteSummaryKeys, deleteSummaryKeysOfKind } from '../summary_keys.js';
const OUTBOX_DDL = `CREATE TABLE IF NOT EXISTS index_outbox (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  record_id TEXT NOT NULL,
  op TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT '',
  conversation_id TEXT,
  scope TEXT,
  enqueued_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  UNIQUE(kind, record_id)
)`;
const CHECKPOINT_DDL = `CREATE TABLE IF NOT EXISTS index_checkpoint (
  name TEXT PRIMARY KEY,
  seq INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
)`;
const CHECKPOINT_NAME = 'index_outbox';
const MAX_ATTEMPTS = 5;
const ERROR_MAX = 400;
const STATEMENTS = new WeakMap();
function statementsOf(db) {
    const cached = STATEMENTS.get(db);
    if (cached !== undefined)
        return cached;
    const fresh = {
        enqueue: db.prepare(`INSERT INTO index_outbox
        (kind, record_id, op, at, conversation_id, scope, enqueued_at, attempts, last_error)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, '')
       ON CONFLICT(kind, record_id) DO UPDATE SET
         op = excluded.op,
         at = excluded.at,
         conversation_id = excluded.conversation_id,
         scope = excluded.scope,
         enqueued_at = excluded.enqueued_at,
         attempts = 0,
         last_error = ''`),
        head: db.prepare(`SELECT seq, kind, record_id, op, at, conversation_id, scope
       FROM index_outbox WHERE attempts < ? ORDER BY seq ASC LIMIT ?`),
        status: db.prepare('SELECT count(*) AS c, COALESCE(max(seq), 0) AS maxSeq FROM index_outbox'),
        dead: db.prepare('SELECT count(*) AS c FROM index_outbox WHERE attempts >= ?'),
        checkpoint: db.prepare('SELECT seq FROM index_checkpoint WHERE name = ?'),
        bumpCheckpoint: db.prepare(`INSERT INTO index_checkpoint (name, seq, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET
         seq = MAX(index_checkpoint.seq, excluded.seq),
         updated_at = excluded.updated_at`),
        deleteEvent: db.prepare('DELETE FROM index_outbox WHERE seq = ?'),
        failEvent: db.prepare('UPDATE index_outbox SET attempts = attempts + 1, last_error = ? WHERE seq = ?'),
        record: db.prepare(`SELECT rid, kind, id, at, body, scope, person_id, conversation_id
       FROM records WHERE kind = ? AND id = ?`),
        messageChunks: db.prepare("SELECT chunk_id, conversation_id FROM memory_chunks WHERE record_id = ? AND kind = 'message'"),
        deleteMessageChunks: db.prepare("DELETE FROM memory_chunks WHERE record_id = ? AND kind = 'message'"),
        artifactIds: db.prepare('SELECT artifact_id FROM artifact_occurrences WHERE record_id = ?'),
        deleteOccurrences: db.prepare('DELETE FROM artifact_occurrences WHERE record_id = ?'),
        repairArtifact: db.prepare(`UPDATE artifacts SET
         occurrence_count = (SELECT count(*) FROM artifact_occurrences o WHERE o.artifact_id = ?),
         first_at = COALESCE((SELECT min(o.at) FROM artifact_occurrences o WHERE o.artifact_id = ?), first_at),
         last_at = COALESCE((SELECT max(o.at) FROM artifact_occurrences o WHERE o.artifact_id = ?), last_at),
         updated_at = ?
       WHERE artifact_id = ?`),
        dropEmptyArtifact: db.prepare('DELETE FROM artifacts WHERE artifact_id = ? AND occurrence_count = 0'),
        deleteRecordFts: db.prepare('DELETE FROM records_fts WHERE rid = ?'),
        deleteRecord: db.prepare('DELETE FROM records WHERE rid = ?'),
    };
    STATEMENTS.set(db, fresh);
    return fresh;
}
const ENSURED = new WeakSet();
export function ensureIndexOutbox(db) {
    if (ENSURED.has(db))
        return;
    db.exec(OUTBOX_DDL);
    db.exec(CHECKPOINT_DDL);
    ENSURED.add(db);
}
function isoNow() {
    return new Date().toISOString();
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
export function enqueueOutbox(db, event) {
    ensureIndexOutbox(db);
    statementsOf(db).enqueue.run(event.kind, event.recordId, event.op, event.at, event.conversationId ?? null, event.scope ?? null, isoNow());
}
export function outboxStatus(db) {
    ensureIndexOutbox(db);
    const statements = statementsOf(db);
    const row = statements.status.get();
    const cp = statements.checkpoint.get(CHECKPOINT_NAME);
    const dead = statements.dead.get(MAX_ATTEMPTS);
    return {
        pending: numberish(row?.['c']),
        lastSeq: numberish(row?.['maxSeq']),
        checkpoint: numberish(cp?.['seq']),
        dead: numberish(dead?.['c']),
    };
}
function addConversation(context, scope, conversationId) {
    if (conversationId === '')
        return;
    context.conversations.set(`${scope}\u0000${conversationId}`, { scope, conversationId });
}
function removeOccurrences(db, recordId, context) {
    const statements = statementsOf(db);
    for (const row of statements.artifactIds.all(recordId)) {
        const artifactId = textish(row['artifact_id']);
        if (artifactId !== '')
            context.artifacts.add(artifactId);
    }
    statements.deleteOccurrences.run(recordId);
}
function deleteEvent(db, event, context) {
    const statements = statementsOf(db);
    const row = statements.record.get(event.kind, event.recordId);
    const scope = textish(row?.['scope']) || event.scope || 'u-1';
    const chunks = statements.messageChunks.all(event.recordId);
    let conversationId = textish(row?.['conversation_id']) || event.conversationId || '';
    if (conversationId === '') {
        for (const chunk of chunks) {
            const candidate = textish(chunk['conversation_id']);
            if (candidate !== '') {
                conversationId = candidate;
                break;
            }
        }
    }
    addConversation(context, scope, conversationId);
    if (row !== undefined) {
        const rid = numberish(row['rid']);
        statements.deleteRecordFts.run(rid);
        statements.deleteRecord.run(rid);
    }
    if (event.kind !== 'chat' && row === undefined)
        return;
    for (const chunk of chunks) {
        const chunkId = textish(chunk['chunk_id']);
        if (chunkId !== '')
            deleteChunkFts(db, chunkId);
    }
    enqueueVectorChanges(db, chunks.flatMap((chunk) => {
        const chunkId = textish(chunk['chunk_id']);
        return chunkId === '' ? [] : [{ key: vectorKeyOfChunk(chunkId), op: 'delete' }];
    }));
    statements.deleteMessageChunks.run(event.recordId);
    removeOccurrences(db, event.recordId, context);
}
function upsertEvent(db, event, context) {
    const statements = statementsOf(db);
    const row = statements.record.get(event.kind, event.recordId);
    if (row === undefined) {
        deleteEvent(db, event, context);
        return;
    }
    const scope = textish(row['scope']) || event.scope || 'u-1';
    const personId = textish(row['person_id']) || null;
    const body = (() => {
        const raw = row['body'];
        if (typeof raw !== 'string')
            return undefined;
        try {
            return JSON.parse(raw);
        }
        catch {
            return undefined;
        }
    })();
    const text = event.kind === 'chat' ? chatTextOfBody(body) : recordTextOf(event.kind, body);
    const oldConversation = textish(row['conversation_id']) || event.conversationId || '';
    if (oldConversation !== '')
        addConversation(context, scope, oldConversation);
    removeOccurrences(db, event.recordId, context);
    const result = applyRecordLayers(db, {
        rid: numberish(row['rid']),
        kind: event.kind,
        id: event.recordId,
        at: textish(row['at']) || event.at,
        scope,
        personId,
        text,
        rebuildEpisode: false,
    });
    addConversation(context, scope, result.conversationId);
}
function processEvents(db, events, context) {
    for (const event of events) {
        if (event.op === 'delete')
            deleteEvent(db, event, context);
        else
            upsertEvent(db, event, context);
    }
    for (const item of context.conversations.values()) {
        rebuildEpisodes(db, item.scope, item.conversationId);
    }
    const statements = statementsOf(db);
    const now = isoNow();
    for (const artifactId of context.artifacts) {
        statements.repairArtifact.run(artifactId, artifactId, artifactId, now, artifactId);
        statements.dropEmptyArtifact.run(artifactId);
    }
}
function processOne(db, event) {
    const context = { conversations: new Map(), artifacts: new Set() };
    processEvents(db, [event], context);
    statementsOf(db).deleteEvent.run(event.seq);
    statementsOf(db).bumpCheckpoint.run(CHECKPOINT_NAME, event.seq, isoNow());
}
function markFailure(db, event, error) {
    const text = (error instanceof Error ? error.message : String(error)).slice(0, ERROR_MAX);
    statementsOf(db).failEvent.run(text, event.seq);
}
export function drainOutbox(handle, limit = 200) {
    const db = handle.db;
    ensureIndexOutbox(db);
    const statements = statementsOf(db);
    const raw = statements.head.all(MAX_ATTEMPTS, Math.max(1, Math.round(limit)));
    const events = raw.map((row) => ({
        seq: numberish(row['seq']),
        kind: textish(row['kind']),
        recordId: textish(row['record_id']),
        op: textish(row['op']) === 'delete' ? 'delete' : 'upsert',
        at: textish(row['at']),
        conversationId: textish(row['conversation_id']) || undefined,
        scope: textish(row['scope']) || undefined,
    }));
    if (events.length === 0)
        return { processed: 0, failed: 0, pending: outboxStatus(db).pending };
    let processed = 0;
    let failed = 0;
    try {
        handle.transact(() => {
            const context = { conversations: new Map(), artifacts: new Set() };
            processEvents(db, events, context);
            const now = isoNow();
            for (const event of events) {
                statements.deleteEvent.run(event.seq);
                statements.bumpCheckpoint.run(CHECKPOINT_NAME, event.seq, now);
            }
        });
        processed = events.length;
    }
    catch {
        for (const event of events) {
            try {
                handle.transact(() => processOne(db, event));
                processed += 1;
            }
            catch (error) {
                failed += 1;
                try {
                    handle.transact(() => markFailure(db, event, error));
                }
                catch {
                }
            }
        }
    }
    return { processed, failed, pending: outboxStatus(db).pending };
}
export function drainAfterWrite(handle, limit = 200) {
    try {
        drainOutbox(handle, limit);
    }
    catch {
    }
}
const REMOVE_BATCH = 500;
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
        db.prepare('DELETE FROM records_fts WHERE rid = ?').run(rid);
        deleteSummaryKeys(db, kind, id);
        removed = numberish(db.prepare('DELETE FROM records WHERE rid = ?').run(rid).changes) > 0;
        if (removed)
            bumpRecordRev(db, kind);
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
            db.prepare('DELETE FROM records_fts WHERE rid IN (SELECT rid FROM records WHERE kind = ?)').run(kind);
            deleteSummaryKeysOfKind(db, kind);
            removed = numberish(db.prepare('DELETE FROM records WHERE kind = ?').run(kind).changes);
            if (removed > 0)
                bumpRecordRev(db, kind);
        });
        return removed;
    }
    let total = 0;
    for (let start = 0; start < ids.length; start += REMOVE_BATCH) {
        const batch = ids.slice(start, start + REMOVE_BATCH);
        const placeholders = batch.map(() => '?').join(',');
        const victimsSql = `SELECT id, conversation_id, scope FROM records WHERE kind = ? AND id NOT IN (${placeholders})`;
        const ftsSql = `DELETE FROM records_fts WHERE rid IN (SELECT rid FROM records WHERE kind = ? AND id NOT IN (${placeholders}))`;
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
            db.prepare(ftsSql).run(kind, ...batch);
            db.prepare(`DELETE FROM summary_keys_fts WHERE kind = ? AND id NOT IN (${placeholders})`).run(kind, ...batch);
            removedNow = numberish(db.prepare(recSql).run(kind, ...batch).changes);
            total += removedNow;
            if (removedNow > 0)
                bumpRecordRev(db, kind);
        });
    }
    return total;
}
