import { VECTOR_OUTBOX_MAX_ATTEMPTS, VECTOR_OUTBOX_SCOPE, chunkIdOfVectorKey, ensureVectorOutbox, enqueueVectorChanges, resetVectorOutbox, seedVectorOutbox, vectorOutboxStatus, } from '../db/vector_outbox.js';
import { contentHash } from './store.js';
import { embeddingSegmentsOf, embeddingTextOf } from './index.js';
const YIELD_EVERY = 8;
function num(value) {
    if (typeof value === 'number')
        return value;
    if (typeof value === 'bigint')
        return Number(value);
    return 0;
}
function str(value) {
    return typeof value === 'string' ? value : '';
}
function nowIso() {
    return new Date().toISOString();
}
async function drainVectorOutbox(handle, embedder, store, chunks, limit, runtimeKey) {
    const dim = embedder.status().dim;
    const db = handle.db;
    ensureVectorOutbox(db);
    const checkpoint = num(db.prepare('SELECT seq FROM vector_checkpoint WHERE name = ?').get(VECTOR_OUTBOX_SCOPE)?.['seq']);
    const events = db
        .prepare(`SELECT seq, vkey, op, attempts FROM vector_outbox
       WHERE scope = ? AND seq > ? ORDER BY seq ASC LIMIT ?`)
        .all(VECTOR_OUTBOX_SCOPE, checkpoint, Math.max(1, Math.round(limit)));
    if (events.length === 0) {
        const status = vectorOutboxStatus(db);
        return { processed: 0, failed: 0, pending: status.pending, dead: status.dead };
    }
    const upserts = [];
    const deletes = [];
    const failures = [];
    const ids = [];
    for (const event of events) {
        const id = chunkIdOfVectorKey(str(event['vkey']));
        if (id !== undefined)
            ids.push(id);
    }
    const rows = new Map();
    if (ids.length > 0 && chunks.byIds !== undefined) {
        for (const row of chunks.byIds(ids))
            rows.set(row.id, { text: row.text });
    }
    let computed = 0;
    for (const event of events) {
        const seq = num(event['seq']);
        const key = str(event['vkey']);
        const id = chunkIdOfVectorKey(key);
        if (str(event['op']) === 'delete' || id === undefined) {
            deletes.push({ eventSeq: seq, key });
            continue;
        }
        const text = rows.get(id)?.text ?? '';
        if (text.trim() === '') {
            deletes.push({ eventSeq: seq, key });
            continue;
        }
        const parts = embeddingSegmentsOf(text);
        if (parts.length === 0) {
            deletes.push({ eventSeq: seq, key });
            continue;
        }
        const vectors = [];
        let usable = true;
        for (const part of parts) {
            const embedded = await embedder.embed(embeddingTextOf(part));
            computed += 1;
            if (embedded === undefined || embedded.length !== dim) {
                usable = false;
                break;
            }
            vectors.push(embedded);
        }
        if (!usable) {
            failures.push({ eventSeq: seq, message: 'embed unavailable' });
        }
        else {
            for (let index = 0; index < parts.length; index += 1) {
                const part = parts[index] ?? '';
                const vector = vectors[index];
                if (vector === undefined)
                    continue;
                upserts.push({
                    eventSeq: seq,
                    key: parts.length === 1 ? key : `${key}#p${index}`,
                    hash: contentHash(embeddingTextOf(part)),
                    vector,
                });
            }
        }
        if (computed > 0 && computed % YIELD_EVERY === 0)
            await new Promise((resolve) => setImmediate(resolve));
    }
    const now = nowIso();
    const maxSeen = events.reduce((max, event) => Math.max(max, num(event['seq'])), 0);
    try {
        handle.transact(() => {
            if (upserts.length > 0 || deletes.length > 0) {
                if (store.applyChunkBatch === undefined)
                    throw new Error('向量 store 不支持 chunk 增量写');
                store.applyChunkBatch(runtimeKey, dim, upserts.map((item) => ({ key: item.key, hash: item.hash, vector: item.vector })), deletes.map((item) => item.key), now);
            }
            const remove = db.prepare('DELETE FROM vector_outbox WHERE seq = ?');
            const fail = db.prepare('UPDATE vector_outbox SET attempts = attempts + 1, last_error = ? WHERE seq = ?');
            const dead = db.prepare(`INSERT INTO vector_dead (seq, scope, vkey, op, attempts, last_error, created_at)
         SELECT seq, scope, vkey, op, attempts + 1, ?, ? FROM vector_outbox WHERE seq = ?`);
            for (const item of upserts)
                remove.run(item.eventSeq);
            for (const item of deletes)
                remove.run(item.eventSeq);
            for (const item of failures) {
                const attempts = num(events.find((row) => num(row['seq']) === item.eventSeq)?.['attempts']);
                if (attempts + 1 >= VECTOR_OUTBOX_MAX_ATTEMPTS) {
                    dead.run(item.message.slice(0, 200), now, item.eventSeq);
                    remove.run(item.eventSeq);
                }
                else {
                    fail.run(item.message.slice(0, 200), item.eventSeq);
                }
            }
            const remaining = db
                .prepare('SELECT min(seq) AS m FROM vector_outbox WHERE scope = ?')
                .get(VECTOR_OUTBOX_SCOPE);
            const nextCheckpoint = remaining?.['m'] === null || remaining?.['m'] === undefined
                ? maxSeen
                : num(remaining?.['m']) - 1;
            db.prepare(`INSERT INTO vector_checkpoint (name, seq, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(name) DO UPDATE SET seq = excluded.seq, updated_at = excluded.updated_at`).run(VECTOR_OUTBOX_SCOPE, nextCheckpoint, now);
        });
    }
    catch (error) {
        const status = vectorOutboxStatus(db);
        return {
            processed: 0,
            failed: events.length,
            pending: status.pending,
            dead: status.dead,
            error: error instanceof Error ? error.message : String(error),
        };
    }
    const deadCount = failures.filter((item) => {
        const attempts = num(events.find((row) => num(row['seq']) === item.eventSeq)?.['attempts']);
        return attempts + 1 >= VECTOR_OUTBOX_MAX_ATTEMPTS;
    }).length;
    const status = vectorOutboxStatus(db);
    return {
        processed: upserts.length + deletes.length + deadCount,
        failed: failures.length - deadCount,
        pending: status.pending,
        dead: status.dead,
    };
}
export function createVectorOutbox(handle, embedder, store, chunks, runtimeKey) {
    return {
        enqueue: (changes) => enqueueVectorChanges(handle.db, changes),
        seedAll: () => seedVectorOutbox(handle, chunks),
        drain: (limit = 200) => drainVectorOutbox(handle, embedder, store, chunks, limit, runtimeKey),
        reset: () => resetVectorOutbox(handle),
        status: () => vectorOutboxStatus(handle.db),
    };
}
