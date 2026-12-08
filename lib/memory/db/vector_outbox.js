import { baseKeyOf } from '../vector/keys.js';
export const VECTOR_OUTBOX_SCOPE = 'chunk';
export const VECTOR_OUTBOX_MAX_ATTEMPTS = 5;
const READY = new WeakSet();
export function ensureVectorOutbox(db) {
    if (READY.has(db))
        return;
    db.exec(`CREATE TABLE IF NOT EXISTS vector_outbox (
    seq         INTEGER PRIMARY KEY AUTOINCREMENT,
    scope       TEXT NOT NULL,
    vkey        TEXT NOT NULL,
    op          TEXT NOT NULL,
    attempts    INTEGER NOT NULL DEFAULT 0,
    last_error  TEXT NOT NULL DEFAULT '',
    enqueued_at TEXT NOT NULL,
    UNIQUE(scope, vkey)
  );
  CREATE INDEX IF NOT EXISTS vector_outbox_seq ON vector_outbox (seq);
  CREATE TABLE IF NOT EXISTS vector_dead (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    seq         INTEGER NOT NULL,
    scope       TEXT NOT NULL,
    vkey        TEXT NOT NULL,
    op          TEXT NOT NULL,
    attempts    INTEGER NOT NULL,
    last_error  TEXT NOT NULL,
    created_at  TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS vector_checkpoint (
    name        TEXT PRIMARY KEY,
    seq         INTEGER NOT NULL DEFAULT 0,
    updated_at  TEXT NOT NULL DEFAULT ''
  )`);
    READY.add(db);
}
function num(value) {
    if (typeof value === 'number')
        return value;
    if (typeof value === 'bigint')
        return Number(value);
    return 0;
}
function text(value) {
    return typeof value === 'string' ? value : '';
}
function nowIso() {
    return new Date().toISOString();
}
export function vectorKeyOfChunk(chunkId) {
    return `ch:${chunkId}`;
}
export function chunkIdOfVectorKey(key) {
    return key.startsWith('ch:') ? baseKeyOf(key.slice(3)) : undefined;
}
export function vectorOutboxStatus(db) {
    ensureVectorOutbox(db);
    const last = db
        .prepare('SELECT min(seq) AS m, max(seq) AS c FROM vector_outbox WHERE scope = ?')
        .get(VECTOR_OUTBOX_SCOPE);
    const cp = db
        .prepare('SELECT seq FROM vector_checkpoint WHERE name = ?')
        .get(VECTOR_OUTBOX_SCOPE);
    const dead = db
        .prepare('SELECT count(*) AS c FROM vector_dead WHERE scope = ?')
        .get(VECTOR_OUTBOX_SCOPE);
    const checkpoint = num(cp?.['seq']);
    const lastSeq = Math.max(num(last?.['c']), checkpoint);
    const span = Math.max(0, lastSeq - checkpoint);
    const pending = last?.['m'] === null || last?.['m'] === undefined
        ? 0
        : span <= 5000
            ? num(db.prepare('SELECT count(*) AS c FROM vector_outbox WHERE scope = ?').get(VECTOR_OUTBOX_SCOPE)?.['c'])
            : span;
    return {
        pending,
        lastSeq,
        checkpoint,
        dead: num(dead?.['c']),
    };
}
export function enqueueVectorChanges(db, changes) {
    if (changes.length === 0)
        return;
    ensureVectorOutbox(db);
    const remove = db.prepare('DELETE FROM vector_outbox WHERE scope = ? AND vkey = ?');
    const insert = db.prepare(`INSERT INTO vector_outbox (scope, vkey, op, attempts, last_error, enqueued_at)
     VALUES (?, ?, ?, 0, '', ?)`);
    const at = nowIso();
    for (const change of changes) {
        if (change.key === '')
            continue;
        remove.run(VECTOR_OUTBOX_SCOPE, change.key);
        insert.run(VECTOR_OUTBOX_SCOPE, change.key, change.op, at);
    }
}
export function seedVectorOutbox(handle, chunks) {
    const db = handle.db;
    ensureVectorOutbox(db);
    handle.transact(() => {
        db.prepare('DELETE FROM vector_outbox WHERE scope = ?').run(VECTOR_OUTBOX_SCOPE);
        db.prepare('DELETE FROM vector_dead WHERE scope = ?').run(VECTOR_OUTBOX_SCOPE);
        db.prepare('DELETE FROM vector_checkpoint WHERE name = ?').run(VECTOR_OUTBOX_SCOPE);
        db.prepare("DELETE FROM sqlite_sequence WHERE name = 'vector_outbox'").run();
    });
    const insert = db.prepare(`INSERT OR IGNORE INTO vector_outbox (scope, vkey, op, attempts, last_error, enqueued_at)
     VALUES (?, ?, 'upsert', 0, '', ?)`);
    const at = nowIso();
    let cursor = '';
    let total = 0;
    while (true) {
        const ids = chunks.idsAfter?.(cursor, 500) ?? [];
        if (ids.length === 0)
            break;
        handle.transact(() => {
            for (const id of ids)
                insert.run(VECTOR_OUTBOX_SCOPE, vectorKeyOfChunk(id), at);
        });
        total += ids.length;
        cursor = ids[ids.length - 1] ?? cursor;
        if (ids.length < 500)
            break;
    }
    return total;
}
export function resetVectorOutbox(handle) {
    const db = handle.db;
    ensureVectorOutbox(db);
    handle.transact(() => {
        db.prepare('DELETE FROM vector_outbox WHERE scope = ?').run(VECTOR_OUTBOX_SCOPE);
        db.prepare('DELETE FROM vector_dead WHERE scope = ?').run(VECTOR_OUTBOX_SCOPE);
        db.prepare('DELETE FROM vector_checkpoint WHERE name = ?').run(VECTOR_OUTBOX_SCOPE);
        db.prepare("DELETE FROM sqlite_sequence WHERE name = 'vector_outbox'").run();
    });
}
export function replayVectorDead(handle, limit = 500) {
    const db = handle.db;
    ensureVectorOutbox(db);
    const cap = Math.min(Math.max(limit, 1), 5000);
    const rows = db
        .prepare('SELECT id, vkey, op FROM vector_dead WHERE scope = ? ORDER BY seq LIMIT ?')
        .all(VECTOR_OUTBOX_SCOPE, cap);
    let replayed = 0;
    let superseded = 0;
    if (rows.length > 0) {
        const pending = db.prepare('SELECT 1 AS hit FROM vector_outbox WHERE scope = ? AND vkey = ?');
        const insert = db.prepare(`INSERT OR IGNORE INTO vector_outbox (scope, vkey, op, attempts, last_error, enqueued_at)
       VALUES (?, ?, ?, 0, '', ?)`);
        const remove = db.prepare('DELETE FROM vector_dead WHERE id = ?');
        const at = nowIso();
        handle.transact(() => {
            for (const row of rows) {
                const key = text(row['vkey']);
                if (pending.get(VECTOR_OUTBOX_SCOPE, key) === undefined) {
                    insert.run(VECTOR_OUTBOX_SCOPE, key, row['op'] === 'delete' ? 'delete' : 'upsert', at);
                    replayed += 1;
                }
                else {
                    superseded += 1;
                }
                remove.run(num(row['id']));
            }
        });
    }
    const left = db
        .prepare('SELECT count(*) AS c FROM vector_dead WHERE scope = ?')
        .get(VECTOR_OUTBOX_SCOPE);
    return { replayed, superseded, remaining: num(left?.['c']) };
}
