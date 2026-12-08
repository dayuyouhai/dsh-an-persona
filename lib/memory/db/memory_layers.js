import { contentHashOf } from '../content_hash.js';
import { deleteEpisodeFts, writeChunkFts } from './chunk_store.js';
import { enqueueVectorChanges, vectorKeyOfChunk } from './vector_outbox.js';
export const MEMORY_LAYERS_META_KEY = 'memory_layers_version';
export const MEMORY_LAYERS_VERSION = '1';
export const CONVERSATION_GAP_MS = 10 * 60 * 1000;
export const ARTIFACT_MIN_CHARS = 200;
export const EPISODE_MAX_CHARS = 8_000;
export const EPISODE_MAX_MESSAGES = 50;
export const EPISODE_OVERLAP_MESSAGES = 1;
const REFERENCE_KEYS = new Set(['id', 'basedOn', 'repeatOf', 'supersededBy', 'rid', 'at']);
const ISO_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const ARTIFACT_MARKER = /【提示词】|^生成图片：/u;
const STATEMENTS = new WeakMap();
function statementsOf(db) {
    const cached = STATEMENTS.get(db);
    if (cached !== undefined)
        return cached;
    const fresh = {
        updateRecord: db.prepare('UPDATE records SET content_hash = ?, conversation_id = ?, canonical_id = ? WHERE rid = ?'),
        upsertMessage: db.prepare(`INSERT INTO memory_chunks
        (chunk_id, kind, scope, person_id, conversation_id, record_id, at_start, at_end, text,
         content_hash, char_count, message_ids, created_at, updated_at)
       VALUES (?, 'message', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(chunk_id) DO UPDATE SET
         scope = excluded.scope,
         person_id = excluded.person_id,
         conversation_id = excluded.conversation_id,
         at_start = excluded.at_start,
         at_end = excluded.at_end,
         text = excluded.text,
         content_hash = excluded.content_hash,
         char_count = excluded.char_count,
         message_ids = excluded.message_ids,
         updated_at = excluded.updated_at`),
        insertArtifact: db.prepare(`INSERT OR IGNORE INTO artifacts
        (artifact_id, type, content_hash, text, occurrence_count, first_at, last_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)`),
        insertOccurrence: db.prepare('INSERT OR IGNORE INTO artifact_occurrences (artifact_id, record_id, at) VALUES (?, ?, ?)'),
        bumpArtifact: db.prepare(`UPDATE artifacts SET
         occurrence_count = occurrence_count + 1,
         last_at = CASE WHEN ? > last_at THEN ? ELSE last_at END,
         updated_at = ?
       WHERE artifact_id = ?`),
        repairArtifacts: db.prepare(`UPDATE artifacts SET
         occurrence_count = (SELECT count(*) FROM artifact_occurrences o WHERE o.artifact_id = artifacts.artifact_id),
         first_at = COALESCE((SELECT min(o.at) FROM artifact_occurrences o WHERE o.artifact_id = artifacts.artifact_id), first_at),
         last_at = COALESCE((SELECT max(o.at) FROM artifact_occurrences o WHERE o.artifact_id = artifacts.artifact_id), last_at)`),
        selectEpisodeMessages: db.prepare(`SELECT record_id, person_id, at_start, text FROM memory_chunks
       WHERE kind = 'message' AND conversation_id = ?
       ORDER BY at_start ASC, record_id ASC`),
        selectEpisodeIds: db.prepare("SELECT chunk_id FROM memory_chunks WHERE kind = 'episode' AND conversation_id = ?"),
        deleteEpisodes: db.prepare("DELETE FROM memory_chunks WHERE kind = 'episode' AND conversation_id = ?"),
        upsertEpisode: db.prepare(`INSERT INTO memory_chunks
        (chunk_id, kind, scope, person_id, conversation_id, record_id, at_start, at_end, text,
         content_hash, char_count, message_ids, created_at, updated_at)
       VALUES (?, 'episode', ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(chunk_id) DO UPDATE SET
         scope = excluded.scope,
         person_id = excluded.person_id,
         at_start = excluded.at_start,
         at_end = excluded.at_end,
         text = excluded.text,
         content_hash = excluded.content_hash,
         char_count = excluded.char_count,
         message_ids = excluded.message_ids,
         updated_at = excluded.updated_at`),
        previousChat: db.prepare(`SELECT at, conversation_id FROM records
       WHERE kind = 'chat' AND scope = ? AND rid <> ? AND (at < ? OR (at = ? AND rid < ?))
       ORDER BY at DESC, rid DESC LIMIT 1`),
    };
    STATEMENTS.set(db, fresh);
    return fresh;
}
function isoNow() {
    return new Date().toISOString();
}
function scopeOfRaw(raw) {
    return typeof raw === 'string' && raw !== '' ? raw : 'u-1';
}
function asString(raw) {
    return typeof raw === 'string' ? raw : '';
}
export function chatTextOfBody(body) {
    if (body !== null && typeof body === 'object' && !Array.isArray(body)) {
        const text = body['text'];
        if (typeof text === 'string')
            return text;
    }
    return '';
}
function recordTextOfBody(value, depth = 0) {
    if (depth > 4)
        return '';
    if (typeof value === 'string')
        return ISO_STAMP.test(value) ? '' : value;
    if (typeof value === 'number' || typeof value === 'boolean')
        return String(value);
    if (Array.isArray(value))
        return value.map((item) => recordTextOfBody(item, depth + 1)).join(' ');
    if (value !== null && typeof value === 'object') {
        const parts = [];
        for (const [key, item] of Object.entries(value)) {
            if (REFERENCE_KEYS.has(key))
                continue;
            parts.push(recordTextOfBody(item, depth + 1));
        }
        return parts.join(' ');
    }
    return '';
}
function parseBody(raw) {
    if (typeof raw !== 'string')
        return undefined;
    try {
        return JSON.parse(raw);
    }
    catch {
        return undefined;
    }
}
export function recordTextOf(kind, body) {
    return kind === 'chat' ? chatTextOfBody(body) : recordTextOfBody(body);
}
function artifactTypeOf(text) {
    if (ARTIFACT_MARKER.test(text))
        return 'prompt';
    if (text.length >= ARTIFACT_MIN_CHARS)
        return 'long-text';
    return undefined;
}
function newConversationId(scope, at, rid) {
    return `conv:${scope}:${at}:${rid}`;
}
function gapMs(previousAt, at) {
    const previous = Date.parse(previousAt);
    const current = Date.parse(at);
    if (!Number.isFinite(previous) || !Number.isFinite(current))
        return Number.POSITIVE_INFINITY;
    return current - previous;
}
function conversationOf(db, layers, input) {
    if (input.conversationId !== undefined && input.conversationId !== null)
        return input.conversationId;
    const scope = scopeOfRaw(input.scope);
    const previous = layers.previousChat.get(scope, input.rid, input.at, input.at, input.rid);
    const previousAt = asString(previous?.['at']);
    const previousId = asString(previous?.['conversation_id']);
    const gap = previousAt === '' ? Number.NaN : gapMs(previousAt, input.at);
    if (previousAt !== '' && previousId !== '' && gap >= 0 && gap <= CONVERSATION_GAP_MS) {
        return previousId;
    }
    return newConversationId(scope, input.at, input.rid);
}
export function rebuildEpisodes(db, scope, conversationId) {
    if (conversationId === '')
        return;
    const layers = statementsOf(db);
    deleteEpisodeFts(db, conversationId);
    const old = layers.selectEpisodeIds.all(conversationId);
    layers.deleteEpisodes.run(conversationId);
    const rows = layers.selectEpisodeMessages.all(conversationId);
    const changes = old.map((row) => ({
        key: vectorKeyOfChunk(asString(row['chunk_id'])),
        op: 'delete',
    }));
    if (rows.length === 0) {
        enqueueVectorChanges(db, changes);
        return;
    }
    const now = isoNow();
    let start = 0;
    let index = 0;
    while (start < rows.length) {
        let end = start;
        let chars = 0;
        while (end < rows.length) {
            const row = rows[end];
            if (row === undefined)
                break;
            const text = asString(row['text']);
            const addition = text.length + (end === start ? 0 : 1);
            if (end > start &&
                (end - start >= EPISODE_MAX_MESSAGES || chars + addition > EPISODE_MAX_CHARS)) {
                break;
            }
            chars += addition;
            end += 1;
        }
        const window = rows.slice(start, end);
        const texts = [];
        const ids = [];
        let atStart = '';
        let atEnd = '';
        let personId = null;
        for (const row of window) {
            texts.push(asString(row['text']));
            ids.push(asString(row['record_id']));
            if (personId === null)
                personId = asString(row['person_id']) || null;
            const at = asString(row['at_start']);
            if (atStart === '')
                atStart = at;
            atEnd = at;
        }
        const text = texts.join('\n');
        layers.upsertEpisode.run(`e:${conversationId}:${index}`, scopeOfRaw(scope), personId, conversationId, atStart, atEnd, text, contentHashOf(text), text.length, JSON.stringify(ids), now, now);
        writeChunkFts(db, `e:${conversationId}:${index}`, text);
        changes.push({ key: vectorKeyOfChunk(`e:${conversationId}:${index}`), op: 'upsert' });
        index += 1;
        if (end >= rows.length)
            break;
        const next = Math.max(start + 1, end - EPISODE_OVERLAP_MESSAGES);
        if (next <= start)
            break;
        start = next;
    }
    enqueueVectorChanges(db, changes);
}
function writeArtifact(db, layers, input) {
    const type = artifactTypeOf(input.text);
    if (type === undefined)
        return undefined;
    const hash = contentHashOf(input.text);
    const artifactId = `a:${hash}`;
    const now = isoNow();
    layers.insertArtifact.run(artifactId, type, hash, input.text, input.at, input.at, now, now);
    const inserted = layers.insertOccurrence.run(artifactId, input.id, input.at);
    if (Number(inserted.changes) > 0)
        layers.bumpArtifact.run(input.at, input.at, now, artifactId);
    return artifactId;
}
export function applyRecordLayers(db, input) {
    const layers = statementsOf(db);
    const scope = scopeOfRaw(input.scope);
    const hash = contentHashOf(input.text);
    const artifactId = artifactTypeOf(input.text) === undefined ? undefined : `a:${hash}`;
    const canonicalId = artifactId ?? `h:${hash}`;
    const conversationId = input.kind === 'chat' ? conversationOf(db, layers, input) : '';
    layers.updateRecord.run(hash, conversationId === '' ? null : conversationId, canonicalId, input.rid);
    if (input.kind !== 'chat') {
        return { contentHash: hash, canonicalId, conversationId };
    }
    const now = isoNow();
    layers.upsertMessage.run(`m:${input.id}`, scope, input.personId ?? null, conversationId, input.id, input.at, input.at, input.text, hash, input.text.length, JSON.stringify([input.id]), now, now);
    writeChunkFts(db, `m:${input.id}`, input.text);
    enqueueVectorChanges(db, [{ key: vectorKeyOfChunk(`m:${input.id}`), op: 'upsert' }]);
    const writtenArtifact = writeArtifact(db, layers, { ...input, scope });
    if (input.rebuildEpisode !== false)
        rebuildEpisodes(db, scope, conversationId);
    return { contentHash: hash, canonicalId, conversationId, artifactId: writtenArtifact };
}
export function backfillMemoryLayers(db) {
    const savepoint = 'memory_layers_backfill';
    db.exec(`SAVEPOINT ${savepoint}`);
    try {
        const lastChat = new Map();
        const conversations = new Map();
        const layers = statementsOf(db);
        const rows = db
            .prepare('SELECT rid, kind, id, at, body, scope, person_id FROM records ORDER BY at ASC, rid ASC')
            .iterate();
        let count = 0;
        for (const row of rows) {
            count += 1;
            const rid = typeof row['rid'] === 'number' ? row['rid'] : Number(row['rid']);
            const kind = asString(row['kind']);
            const id = asString(row['id']);
            const at = asString(row['at']);
            const scope = scopeOfRaw(row['scope']);
            const body = parseBody(row['body']);
            const text = recordTextOf(kind, body);
            let conversationId;
            if (kind === 'chat') {
                const previous = lastChat.get(scope);
                const gap = previous === undefined ? Number.NaN : gapMs(previous.at, at);
                conversationId =
                    previous !== undefined &&
                        previous.conversationId !== '' &&
                        gap >= 0 &&
                        gap <= CONVERSATION_GAP_MS
                        ? previous.conversationId
                        : newConversationId(scope, at, rid);
                lastChat.set(scope, { at, conversationId });
                conversations.set(conversationId, scope);
            }
            applyRecordLayers(db, {
                rid,
                kind,
                id,
                at,
                scope,
                personId: asString(row['person_id']) || null,
                text,
                conversationId,
                rebuildEpisode: false,
            });
        }
        for (const [conversationId, scope] of conversations) {
            rebuildEpisodes(db, scope, conversationId);
        }
        layers.repairArtifacts.run();
        db.exec(`RELEASE ${savepoint}`);
        return count;
    }
    catch (error) {
        try {
            db.exec(`ROLLBACK TO ${savepoint}`);
            db.exec(`RELEASE ${savepoint}`);
        }
        catch {
        }
        throw error;
    }
}
export function ensureMemoryLayers(db) {
    const row = db
        .prepare('SELECT value FROM meta WHERE key = ?')
        .get(MEMORY_LAYERS_META_KEY);
    if (typeof row?.value === 'string' && row.value === MEMORY_LAYERS_VERSION)
        return 0;
    const count = backfillMemoryLayers(db);
    db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(MEMORY_LAYERS_META_KEY, MEMORY_LAYERS_VERSION);
    return count;
}
