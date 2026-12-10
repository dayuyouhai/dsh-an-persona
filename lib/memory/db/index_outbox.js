import { applyRecordLayers, chatTextOfBody, recordTextOf, rebuildEpisodes } from './memory_layers.js';
import { deleteChunkFts } from './chunk_store.js';
import { deleteRecordFts } from './record_fts.js';
import { enqueueVectorChanges, vectorKeyOfChunk } from './vector_outbox.js';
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
const CHUNK_STATEMENTS = new WeakMap();
function chunkStatementsOf(db) {
    const cached = CHUNK_STATEMENTS.get(db);
    if (cached !== undefined)
        return cached;
    const fresh = {
        messageChunks: db.prepare("SELECT chunk_id, conversation_id FROM memory_chunks WHERE record_id = ? AND kind = 'message'"),
        deleteMessageChunks: db.prepare("DELETE FROM memory_chunks WHERE record_id = ? AND kind = 'message'"),
    };
    CHUNK_STATEMENTS.set(db, fresh);
    return fresh;
}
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
        artifactIds: db.prepare('SELECT artifact_id FROM artifact_occurrences WHERE record_id = ?'),
        deleteOccurrences: db.prepare('DELETE FROM artifact_occurrences WHERE record_id = ?'),
        repairArtifact: db.prepare(`UPDATE artifacts SET
         occurrence_count = (SELECT count(*) FROM artifact_occurrences o WHERE o.artifact_id = ?),
         first_at = COALESCE((SELECT min(o.at) FROM artifact_occurrences o WHERE o.artifact_id = ?), first_at),
         last_at = COALESCE((SELECT max(o.at) FROM artifact_occurrences o WHERE o.artifact_id = ?), last_at),
         updated_at = ?
       WHERE artifact_id = ?`),
        dropEmptyArtifact: db.prepare('DELETE FROM artifacts WHERE artifact_id = ? AND occurrence_count = 0'),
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
function deleteEvent(truth, layers, event, context) {
    const statements = statementsOf(truth);
    const row = statements.record.get(event.kind, event.recordId);
    const scope = textish(row?.['scope']) || event.scope || 'u-1';
    const chunks = chunkStatementsOf(layers).messageChunks.all(event.recordId);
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
        deleteRecordFts(truth, rid);
        statements.deleteRecord.run(rid);
    }
    if (event.kind !== 'chat' && row === undefined)
        return;
    for (const chunk of chunks) {
        const chunkId = textish(chunk['chunk_id']);
        if (chunkId !== '')
            deleteChunkFts(layers, chunkId);
    }
    enqueueVectorChanges(layers, chunks.flatMap((chunk) => {
        const chunkId = textish(chunk['chunk_id']);
        return chunkId === '' ? [] : [{ key: vectorKeyOfChunk(chunkId), op: 'delete' }];
    }));
    chunkStatementsOf(layers).deleteMessageChunks.run(event.recordId);
    removeOccurrences(truth, event.recordId, context);
}
function upsertEvent(truth, layers, event, context) {
    const statements = statementsOf(truth);
    const row = statements.record.get(event.kind, event.recordId);
    if (row === undefined) {
        deleteEvent(truth, layers, event, context);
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
    removeOccurrences(truth, event.recordId, context);
    const result = applyRecordLayers(truth, {
        rid: numberish(row['rid']),
        kind: event.kind,
        id: event.recordId,
        at: textish(row['at']) || event.at,
        scope,
        personId,
        text,
        conversationId: oldConversation === '' ? undefined : oldConversation,
        rebuildEpisode: false,
    }, layers);
    addConversation(context, scope, result.conversationId);
}
function processEvents(truth, layers, events, context) {
    for (const event of events) {
        if (event.op === 'delete')
            deleteEvent(truth, layers, event, context);
        else
            upsertEvent(truth, layers, event, context);
    }
    for (const item of context.conversations.values()) {
        rebuildEpisodes(layers, item.scope, item.conversationId);
    }
    const statements = statementsOf(truth);
    const now = isoNow();
    for (const artifactId of context.artifacts) {
        statements.repairArtifact.run(artifactId, artifactId, artifactId, now, artifactId);
        statements.dropEmptyArtifact.run(artifactId);
    }
}
function processOne(truth, layers, event) {
    const context = { conversations: new Map(), artifacts: new Set() };
    processEvents(truth, layers, [event], context);
}
function markFailure(db, event, error) {
    const text = (error instanceof Error ? error.message : String(error)).slice(0, ERROR_MAX);
    statementsOf(db).failEvent.run(text, event.seq);
}
export function drainOutbox(handle, limit = 200, layersHandle = handle) {
    const db = handle.db;
    const layers = layersHandle.db;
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
            layersHandle.transact(() => {
                const context = { conversations: new Map(), artifacts: new Set() };
                processEvents(db, layers, events, context);
            });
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
                handle.transact(() => {
                    layersHandle.transact(() => processOne(db, layers, event));
                    statements.deleteEvent.run(event.seq);
                    statements.bumpCheckpoint.run(CHECKPOINT_NAME, event.seq, isoNow());
                });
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
