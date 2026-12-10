import { CHUNK_DDL } from '../../kernel/storage/schema/chunk.js';
import { expressionOf, queryTokens, tokenFields } from './text.js';
import { aliveTokens, orderByWeighted, weightsOf } from './relevance.js';
const FTS_MARKER = 'memory_chunks_fts:built';
export function ensureChunkTable(db) {
    db.exec(CHUNK_DDL);
}
function rowOf(raw) {
    const messageIds = (() => {
        try {
            const parsed = JSON.parse(String(raw['message_ids'] ?? '[]'));
            return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
        }
        catch {
            return [];
        }
    })();
    return {
        id: String(raw['chunk_id'] ?? ''),
        kind: String(raw['kind'] ?? ''),
        scope: String(raw['scope'] ?? ''),
        personId: String(raw['person_id'] ?? ''),
        conversationId: String(raw['conversation_id'] ?? ''),
        recordId: String(raw['record_id'] ?? ''),
        at: String(raw['at_start'] ?? ''),
        text: String(raw['text'] ?? ''),
        messageIds,
    };
}
const STATEMENTS = new WeakMap();
const MAPPED = new WeakSet();
export function syncChunkFtsMap(db) {
    if (MAPPED.has(db))
        return true;
    statementsOf(db);
    const fts = Number(db.prepare('SELECT count(*) AS c FROM memory_chunks_fts').get()?.['c'] ?? 0);
    if (fts === 0) {
        MAPPED.add(db);
        return true;
    }
    const mapped = Number(db.prepare('SELECT count(*) AS c FROM chunk_fts_ids').get()?.['c'] ?? 0);
    if (mapped === fts) {
        MAPPED.add(db);
        return true;
    }
    try {
        db.exec('BEGIN');
    }
    catch {
        return false;
    }
    try {
        db.exec('DELETE FROM chunk_fts_ids');
        db.exec('INSERT INTO chunk_fts_ids (chunk_id, fts_rowid) SELECT chunk_id, rowid FROM memory_chunks_fts');
        db.exec('COMMIT');
        MAPPED.add(db);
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
function statementsOf(db) {
    ensureChunkTable(db);
    const cached = STATEMENTS.get(db);
    if (cached !== undefined)
        return cached;
    const fresh = {
        all: db.prepare(`SELECT chunk_id, kind, scope, person_id, conversation_id, record_id, at_start, text, message_ids
       FROM memory_chunks WHERE kind IN ('message', 'episode')
       ORDER BY at_start ASC, chunk_id ASC`),
        search: db.prepare(`SELECT c.chunk_id, c.kind, c.scope, c.person_id, c.conversation_id, c.record_id,
              c.at_start, c.text, c.message_ids
       FROM memory_chunks_fts f
       JOIN memory_chunks c ON c.chunk_id = f.chunk_id
       WHERE memory_chunks_fts MATCH ?
         AND c.kind IN ('message', 'episode')
         AND (? = '' OR c.scope = ? OR c.scope = 'public')
         AND (? = '' OR c.at_start >= ?)
         AND (? = '' OR c.at_start <= ?)
       ORDER BY bm25(memory_chunks_fts)
       LIMIT ?`),
        remove: db.prepare('DELETE FROM memory_chunks_fts WHERE chunk_id = ?'),
        insert: db.prepare('INSERT INTO memory_chunks_fts (chunk_id, bg, ug) VALUES (?, ?, ?)'),
        mapGet: db.prepare('SELECT fts_rowid FROM chunk_fts_ids WHERE chunk_id = ?'),
        mapPut: db.prepare('INSERT OR REPLACE INTO chunk_fts_ids (chunk_id, fts_rowid) VALUES (?, ?)'),
        mapDelete: db.prepare('DELETE FROM chunk_fts_ids WHERE chunk_id = ?'),
        removeByRowid: db.prepare('DELETE FROM memory_chunks_fts WHERE rowid = ?'),
    };
    STATEMENTS.set(db, fresh);
    return fresh;
}
export function writeChunkFts(db, chunkId, text) {
    syncChunkFtsMap(db);
    const statements = statementsOf(db);
    const { bg, ug } = tokenFields(text);
    const hit = statements.mapGet.get(chunkId);
    if (hit !== undefined)
        statements.removeByRowid.run(Number(hit['fts_rowid']));
    else
        statements.remove.run(chunkId);
    const info = statements.insert.run(chunkId, bg, ug);
    statements.mapPut.run(chunkId, Number(info.lastInsertRowid));
}
export function deleteChunkFts(db, chunkId) {
    syncChunkFtsMap(db);
    const statements = statementsOf(db);
    const hit = statements.mapGet.get(chunkId);
    if (hit !== undefined)
        statements.removeByRowid.run(Number(hit['fts_rowid']));
    else
        statements.remove.run(chunkId);
    statements.mapDelete.run(chunkId);
}
export function deleteEpisodeFts(db, conversationId) {
    db.prepare(`DELETE FROM memory_chunks_fts WHERE chunk_id IN (
       SELECT chunk_id FROM memory_chunks WHERE kind = 'episode' AND conversation_id = ?
     )`).run(conversationId);
}
export function rebuildChunkFts(db) {
    ensureChunkTable(db);
    const chunks = Number(db.prepare("SELECT count(*) AS c FROM memory_chunks WHERE kind IN ('message', 'episode')").get()?.['c'] ?? 0);
    const indexed = Number(db.prepare('SELECT count(*) AS c FROM memory_chunks_fts').get()?.['c'] ?? 0);
    const marker = db.prepare('SELECT value FROM meta WHERE key = ?').get(FTS_MARKER);
    if (marker !== undefined && chunks === indexed)
        return 0;
    db.exec('DELETE FROM memory_chunks_fts');
    db.exec('DELETE FROM chunk_fts_ids');
    MAPPED.add(db);
    const statements = statementsOf(db);
    let written = 0;
    db.exec('SAVEPOINT chunk_fts_rebuild');
    try {
        for (const row of statements.all.iterate()) {
            const chunkId = String(row['chunk_id'] ?? '');
            const { bg, ug } = tokenFields(String(row['text'] ?? ''));
            const info = statements.insert.run(chunkId, bg, ug);
            statements.mapPut.run(chunkId, Number(info.lastInsertRowid));
            written += 1;
        }
        db.exec('RELEASE chunk_fts_rebuild');
    }
    catch (error) {
        db.exec('ROLLBACK TO chunk_fts_rebuild');
        db.exec('RELEASE chunk_fts_rebuild');
        throw error;
    }
    db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(FTS_MARKER, '1');
    return written;
}
export function createChunkStore(handle) {
    const db = () => handle.db;
    const all = () => statementsOf(db()).all.all().map(rowOf);
    const search = (query, options = {}) => {
        const tokens = queryTokens(query);
        if (tokens.length === 0)
            return [];
        const dfOf = (token) => {
            try {
                const row = db()
                    .prepare('SELECT count(*) AS c FROM memory_chunks_fts WHERE memory_chunks_fts MATCH ?')
                    .get(`"${token.replace(/"/g, '""')}"`);
                return Number(row?.['c'] ?? 0);
            }
            catch {
                return 0;
            }
        };
        const alive = aliveTokens(tokens, dfOf);
        const usable = alive.length > 0 ? alive : tokens;
        const expression = expressionOf(usable);
        if (expression === undefined)
            return [];
        const limit = Math.max(1, Math.min(options.limit ?? 50, 200));
        const run = (match, take) => {
            try {
                return statementsOf(db()).search.all(match, options.scope ?? '', options.scope ?? '', options.since ?? '', options.since ?? '', options.until ?? '', options.until ?? '', take).map(rowOf);
            }
            catch {
                return [];
            }
        };
        const strict = run(expression.strict, limit);
        if (strict.length > 0)
            return strict;
        if (usable.length <= 1)
            return [];
        const rankByWeight = (rows) => {
            const total = Number(db().prepare("SELECT count(*) AS c FROM memory_chunks WHERE kind IN ('message', 'episode')").get()?.['c'] ?? 0);
            return orderByWeighted(rows, weightsOf(usable, total, dfOf), (row) => row.text);
        };
        if (usable.length <= 4) {
            const union = new Map();
            for (let drop = 0; drop < usable.length; drop += 1) {
                const partial = expressionOf(usable.filter((_token, at) => at !== drop));
                if (partial === undefined)
                    continue;
                for (const row of run(partial.strict, limit))
                    if (!union.has(row.id))
                        union.set(row.id, row);
            }
            if (union.size > 0)
                return rankByWeight([...union.values()]).slice(0, limit);
        }
        return rankByWeight(run(expression.loose, limit * 3)).slice(0, limit);
    };
    const byIds = (ids, options = {}) => {
        const picked = [...new Set(ids)].filter((id) => id !== '').slice(0, 500);
        if (picked.length === 0)
            return [];
        const placeholders = picked.map(() => '?').join(', ');
        const rows = db().prepare(`SELECT chunk_id, kind, scope, person_id, conversation_id, record_id, at_start, text, message_ids
       FROM memory_chunks
       WHERE chunk_id IN (${placeholders})
         AND kind IN ('message', 'episode')
         AND (? = '' OR scope = ? OR scope = 'public')
         AND (? = '' OR at_start >= ?)
         AND (? = '' OR at_start <= ?)
       ORDER BY at_start ASC, chunk_id ASC
       LIMIT ?`).all(...picked, options.scope ?? '', options.scope ?? '', options.since ?? '', options.since ?? '', options.until ?? '', options.until ?? '', Math.max(1, Math.min(options.limit ?? picked.length, 500)));
        return rows.map(rowOf);
    };
    const byScope = (scope, options = {}) => {
        const rows = db().prepare(`SELECT chunk_id, kind, scope, person_id, conversation_id, record_id, at_start, text, message_ids
       FROM memory_chunks
       WHERE kind IN ('message', 'episode')
         AND (scope = ? OR scope = 'public')
         AND (? = '' OR at_start >= ?)
         AND (? = '' OR at_start <= ?)
       ORDER BY at_start ASC, chunk_id ASC
       LIMIT ?`).all(scope, options.since ?? '', options.since ?? '', options.until ?? '', options.until ?? '', Math.max(1, Math.min(options.limit ?? 200, 500)));
        return rows.map(rowOf);
    };
    return {
        all,
        search,
        byIds,
        byScope,
        idsAfter: (afterId, limit = 500) => {
            const page = Math.max(1, Math.min(limit, 500));
            const rows = db().prepare(`SELECT chunk_id FROM memory_chunks
         WHERE kind IN ('message', 'episode') AND chunk_id > ?
         ORDER BY chunk_id ASC LIMIT ?`).all(afterId, page);
            return rows.map((row) => String(row['chunk_id'] ?? '')).filter((id) => id !== '');
        },
        count: () => {
            const row = db()
                .prepare("SELECT count(*) AS c FROM memory_chunks WHERE kind IN ('message', 'episode')")
                .get();
            return Number(row?.['c'] ?? 0);
        },
    };
}
