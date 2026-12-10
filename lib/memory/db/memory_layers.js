import { contentHashOf } from '../content_hash.js';
import { deleteChunkFts, writeChunkFts } from './chunk_store.js';
import { episodeIndexOf, sliceEpisodeWindows } from './episode_windows.js';
import { enqueueVectorChanges, vectorKeyOfChunk } from './vector_outbox.js';
export const MEMORY_LAYERS_META_KEY = 'memory_layers_version';
export const MEMORY_LAYERS_VERSION = '1';
export const CONVERSATION_GAP_MS = 10 * 60 * 1000;
export const ARTIFACT_MIN_CHARS = 200;
const REFERENCE_KEYS = new Set(['id', 'basedOn', 'repeatOf', 'supersededBy', 'rid', 'at']);
const ISO_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const ARTIFACT_MARKER = /【提示词】|^生成图片：/u;
const TRUTH_STATEMENTS = new WeakMap();
const CHUNK_STATEMENTS = new WeakMap();
function truthStatementsOf(db) {
    const cached = TRUTH_STATEMENTS.get(db);
    if (cached !== undefined)
        return cached;
    const fresh = {
        updateRecord: db.prepare('UPDATE records SET content_hash = ?, conversation_id = ?, canonical_id = ? WHERE rid = ?'),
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
        previousChat: db.prepare(`SELECT at, conversation_id FROM records
       WHERE kind = 'chat' AND scope = ? AND rid <> ? AND (at < ? OR (at = ? AND rid < ?))
       ORDER BY at DESC, rid DESC LIMIT 1`),
    };
    TRUTH_STATEMENTS.set(db, fresh);
    return fresh;
}
function chunkStatementsOf(db) {
    const cached = CHUNK_STATEMENTS.get(db);
    if (cached !== undefined)
        return cached;
    const fresh = {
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
        selectEpisodeMessages: db.prepare(`SELECT record_id, person_id, at_start, text FROM memory_chunks
       WHERE kind = 'message' AND conversation_id = ?
       ORDER BY at_start ASC, record_id ASC`),
        selectEpisodeIds: db.prepare(`SELECT chunk_id, content_hash FROM memory_chunks
       WHERE kind = 'episode' AND conversation_id = ?
       ORDER BY at_start ASC, chunk_id ASC`),
        deleteEpisodeById: db.prepare('DELETE FROM memory_chunks WHERE chunk_id = ?'),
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
    };
    CHUNK_STATEMENTS.set(db, fresh);
    return fresh;
}
function isoNow() {
    return new Date().toISOString();
}
export function scopeOfRaw(raw) {
    return typeof raw === 'string' && raw !== '' ? raw : 'u-1';
}
export function asString(raw) {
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
export function parseBody(raw) {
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
export function newConversationId(scope, at, rid) {
    return `conv:${scope}:${at}:${rid}`;
}
export function gapMs(previousAt, at) {
    const previous = Date.parse(previousAt);
    const current = Date.parse(at);
    if (!Number.isFinite(previous) || !Number.isFinite(current))
        return Number.POSITIVE_INFINITY;
    return current - previous;
}
function conversationOf(truth, input) {
    if (input.conversationId !== undefined && input.conversationId !== null)
        return input.conversationId;
    const scope = scopeOfRaw(input.scope);
    const previous = truthStatementsOf(truth).previousChat.get(scope, input.rid, input.at, input.at, input.rid);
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
    const layers = chunkStatementsOf(db);
    const old = layers.selectEpisodeIds.all(conversationId);
    const rows = layers.selectEpisodeMessages.all(conversationId);
    const changes = [];
    const previous = new Map();
    for (const row of old) {
        const chunkId = asString(row['chunk_id']);
        const index = episodeIndexOf(conversationId, chunkId);
        if (index < 0)
            continue;
        previous.set(index, { chunkId, hash: asString(row['content_hash']) });
    }
    const windows = sliceEpisodeWindows(rows);
    const now = isoNow();
    for (let index = 0; index < windows.length; index += 1) {
        const window = windows[index];
        if (window === undefined)
            continue;
        const chunkId = `e:${conversationId}:${index}`;
        const prior = previous.get(index);
        if (prior !== undefined && prior.hash === window.hash)
            continue;
        layers.upsertEpisode.run(chunkId, scopeOfRaw(scope), window.personId, conversationId, window.atStart, window.atEnd, window.text, window.hash, window.text.length, JSON.stringify(window.ids), now, now);
        writeChunkFts(db, chunkId, window.text);
        changes.push({ key: vectorKeyOfChunk(chunkId), op: 'upsert' });
    }
    for (const [index, prior] of previous) {
        if (index < windows.length)
            continue;
        deleteChunkFts(db, prior.chunkId);
        layers.deleteEpisodeById.run(prior.chunkId);
        changes.push({ key: vectorKeyOfChunk(prior.chunkId), op: 'delete' });
    }
    if (changes.length > 0)
        enqueueVectorChanges(db, changes);
}
function writeArtifact(db, input) {
    const type = artifactTypeOf(input.text);
    if (type === undefined)
        return undefined;
    const hash = contentHashOf(input.text);
    const artifactId = `a:${hash}`;
    const now = isoNow();
    const layers = truthStatementsOf(db);
    layers.insertArtifact.run(artifactId, type, hash, input.text, input.at, input.at, now, now);
    const inserted = layers.insertOccurrence.run(artifactId, input.id, input.at);
    if (Number(inserted.changes) > 0)
        layers.bumpArtifact.run(input.at, input.at, now, artifactId);
    return artifactId;
}
export function applyRecordLayers(truth, input, layersDb = truth) {
    const facts = truthStatementsOf(truth);
    const layers = chunkStatementsOf(layersDb);
    const scope = scopeOfRaw(input.scope);
    const hash = contentHashOf(input.text);
    const artifactId = artifactTypeOf(input.text) === undefined ? undefined : `a:${hash}`;
    const canonicalId = artifactId ?? `h:${hash}`;
    const conversationId = input.kind === 'chat' ? conversationOf(truth, input) : '';
    facts.updateRecord.run(hash, conversationId === '' ? null : conversationId, canonicalId, input.rid);
    if (input.kind !== 'chat') {
        return { contentHash: hash, canonicalId, conversationId };
    }
    const now = isoNow();
    layers.upsertMessage.run(`m:${input.id}`, scope, input.personId ?? null, conversationId, input.id, input.at, input.at, input.text, hash, input.text.length, JSON.stringify([input.id]), now, now);
    writeChunkFts(layersDb, `m:${input.id}`, input.text);
    enqueueVectorChanges(layersDb, [{ key: vectorKeyOfChunk(`m:${input.id}`), op: 'upsert' }]);
    const writtenArtifact = writeArtifact(truth, { ...input, scope });
    if (input.rebuildEpisode !== false)
        rebuildEpisodes(layersDb, scope, conversationId);
    return { contentHash: hash, canonicalId, conversationId, artifactId: writtenArtifact };
}
export function repairArtifactCounts(truth) {
    truthStatementsOf(truth).repairArtifacts.run();
}
