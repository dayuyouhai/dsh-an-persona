import { createHash } from 'node:crypto';
import { VECTOR_DIM } from './embedder.js';
import { baseKeyOf } from './keys.js';
import { bucketOf } from './quantize.js';
import { clearGenerationMeta, pruneGenerations, recordGeneration } from './generation_meta.js';
const SCOPE = 'chunk';
export const CHUNK_INDEX_VERSION = 2;
function sourceHashOf(meta) {
    return createHash('sha1')
        .update(meta.keys.join('\n'))
        .update('\u0000')
        .update(meta.hashes.join('\n'))
        .digest('hex');
}
function numberish(value) {
    if (typeof value === 'number')
        return value;
    if (typeof value === 'bigint')
        return Number(value);
    return 0;
}
function textish(value) {
    return typeof value === 'string' ? value : '';
}
function metaOf(db) {
    const row = db
        .prepare('SELECT version, dim, model, generation, points, built_at, source_hash FROM vector_meta WHERE scope = ?')
        .get(SCOPE);
    if (row === undefined)
        return undefined;
    return {
        version: numberish(row['version']),
        dim: numberish(row['dim']),
        model: textish(row['model']),
        generation: numberish(row['generation']),
        points: numberish(row['points']),
        builtAt: textish(row['built_at']),
        sourceHash: textish(row['source_hash']),
    };
}
function countOf(db, generation) {
    const row = db
        .prepare('SELECT count(*) AS c FROM vector_chunk_rows WHERE scope = ? AND generation = ?')
        .get(SCOPE, generation);
    return numberish(row?.['c']);
}
export function readChunkMetaView(db) {
    const meta = metaOf(db);
    if (meta === undefined)
        return undefined;
    return { model: meta.model, points: meta.points, rows: countOf(db, meta.generation), builtAt: meta.builtAt };
}
export function chunkRowsReady(db, model) {
    const meta = metaOf(db);
    if (meta === undefined)
        return false;
    if (meta.version !== CHUNK_INDEX_VERSION || meta.dim !== VECTOR_DIM || meta.model !== model)
        return false;
    return countOf(db, meta.generation) === meta.points;
}
export function writeChunkRows(db, meta, vectors) {
    const expected = meta.keys.length * VECTOR_DIM;
    if (vectors.length !== expected)
        throw new Error(`向量长度不符：期望 ${expected}，实际 ${vectors.length}`);
    const previous = metaOf(db);
    const sourceHash = sourceHashOf(meta);
    if (previous !== undefined && previous.model === meta.model && previous.dim === VECTOR_DIM && previous.sourceHash === sourceHash) {
        if (countOf(db, previous.generation) === meta.keys.length)
            return { changed: false, vacuum: false };
    }
    const modelChanged = previous === undefined || previous.model !== meta.model || previous.dim !== VECTOR_DIM;
    const generation = previous === undefined ? 0 : modelChanged ? previous.generation + 1 : previous.generation;
    if (modelChanged && previous !== undefined) {
        recordGeneration(db, {
            scope: SCOPE,
            generation: previous.generation,
            model: previous.model,
            dim: previous.dim || VECTOR_DIM,
            builtAt: previous.builtAt,
        });
    }
    db.prepare('DELETE FROM vector_chunk_rows WHERE scope = ? AND generation >= ?').run(SCOPE, generation);
    const insert = db.prepare(`INSERT INTO vector_chunk_rows (scope, generation, vkey, hash, label, codes, scale)
     VALUES (?, ?, ?, ?, ?, ?, ?)`);
    for (let index = 0; index < meta.keys.length; index += 1) {
        const key = meta.keys[index] ?? '';
        const hash = meta.hashes[index] ?? '';
        if (key === '')
            continue;
        const label = bucketOf(vectors, index * VECTOR_DIM);
        let peak = 0;
        for (let d = 0; d < VECTOR_DIM; d += 1)
            peak = Math.max(peak, Math.abs(vectors[index * VECTOR_DIM + d] ?? 0));
        const scale = peak === 0 ? 1 : peak / 127;
        const codes = new Int8Array(VECTOR_DIM);
        for (let d = 0; d < VECTOR_DIM; d += 1) {
            const value = vectors[index * VECTOR_DIM + d] ?? 0;
            codes[d] = Math.max(-127, Math.min(127, Math.round(value / scale)));
        }
        insert.run(SCOPE, generation, key, hash, label, Buffer.from(codes.buffer), scale);
    }
    db.prepare(`INSERT OR REPLACE INTO vector_meta (scope, version, dim, model, built_at, generation, source_hash, points)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(SCOPE, CHUNK_INDEX_VERSION, VECTOR_DIM, meta.model, meta.builtAt, generation, sourceHash, meta.keys.length);
    recordGeneration(db, { scope: SCOPE, generation, model: meta.model, dim: VECTOR_DIM, builtAt: meta.builtAt });
    if (modelChanged)
        pruneGenerations(db, SCOPE, generation);
    db.prepare('DELETE FROM vectors WHERE scope = ?').run(SCOPE);
    db.prepare('DELETE FROM vector_segments WHERE scope = ?').run(SCOPE);
    return { changed: true, vacuum: false };
}
export function applyChunkRows(db, model, upserts, deletes, builtAt) {
    let meta = metaOf(db);
    if (meta === undefined || meta.version !== CHUNK_INDEX_VERSION || meta.dim !== VECTOR_DIM || meta.model !== model) {
        const generation = meta === undefined ? 0 : meta.generation + 1;
        if (meta !== undefined) {
            recordGeneration(db, {
                scope: SCOPE,
                generation: meta.generation,
                model: meta.model,
                dim: meta.dim,
                builtAt: meta.builtAt,
            });
        }
        db.prepare('DELETE FROM vector_chunk_rows WHERE scope = ? AND generation >= ?').run(SCOPE, generation);
        meta = {
            version: CHUNK_INDEX_VERSION,
            dim: VECTOR_DIM,
            model,
            generation,
            points: 0,
            builtAt,
            sourceHash: '',
        };
        db.prepare(`INSERT OR REPLACE INTO vector_meta (scope, version, dim, model, built_at, generation, source_hash, points)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(SCOPE, CHUNK_INDEX_VERSION, VECTOR_DIM, model, builtAt, generation, '', 0);
        recordGeneration(db, { scope: SCOPE, generation, model, dim: VECTOR_DIM, builtAt });
        pruneGenerations(db, SCOPE, generation);
    }
    let points = meta.points;
    let upserted = 0;
    const exists = db.prepare('SELECT 1 AS hit FROM vector_chunk_rows WHERE scope = ? AND generation = ? AND vkey = ?');
    const upsert = db.prepare(`INSERT INTO vector_chunk_rows (scope, generation, vkey, hash, label, codes, scale)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(scope, generation, vkey) DO UPDATE SET
       hash = excluded.hash, label = excluded.label, codes = excluded.codes, scale = excluded.scale`);
    const removeVariants = db.prepare(`DELETE FROM vector_chunk_rows
     WHERE scope = ? AND generation = ? AND (vkey = ? OR vkey LIKE ?)`);
    const valid = upserts.filter((item) => item.key !== '' && item.vector.length === VECTOR_DIM);
    const bases = new Set(valid.map((item) => baseKeyOf(item.key)));
    let deleted = 0;
    for (const base of bases) {
        const result = removeVariants.run(SCOPE, meta.generation, base, `${base}#p%`);
        const changes = typeof result.changes === 'number' ? result.changes : Number(result.changes);
        if (changes > 0) {
            points -= changes;
            deleted += changes;
        }
    }
    for (const item of valid) {
        const label = bucketOf(item.vector, 0);
        let peak = 0;
        for (let d = 0; d < VECTOR_DIM; d += 1)
            peak = Math.max(peak, Math.abs(item.vector[d] ?? 0));
        const scale = peak === 0 ? 1 : peak / 127;
        const codes = new Int8Array(VECTOR_DIM);
        for (let d = 0; d < VECTOR_DIM; d += 1) {
            const value = item.vector[d] ?? 0;
            codes[d] = Math.max(-127, Math.min(127, Math.round(value / scale)));
        }
        const existed = exists.get(SCOPE, meta.generation, item.key) !== undefined;
        upsert.run(SCOPE, meta.generation, item.key, item.hash, label, Buffer.from(codes.buffer), scale);
        if (!existed)
            points += 1;
        upserted += 1;
    }
    for (const key of deletes) {
        const base = baseKeyOf(key);
        const result = removeVariants.run(SCOPE, meta.generation, base, `${base}#p%`);
        const changes = typeof result.changes === 'number' ? result.changes : Number(result.changes);
        if (changes > 0) {
            points -= changes;
            deleted += changes;
        }
    }
    if (points < 0)
        points = countOf(db, meta.generation);
    db.prepare('UPDATE vector_meta SET built_at = ?, source_hash = ?, points = ? WHERE scope = ? AND generation = ?').run(builtAt, '', points, SCOPE, meta.generation);
    recordGeneration(db, { scope: SCOPE, generation: meta.generation, model: meta.model, dim: VECTOR_DIM, builtAt });
    return { upserted, deleted };
}
export function clearChunkRows(db) {
    db.prepare('DELETE FROM vector_chunk_rows WHERE scope = ?').run(SCOPE);
    db.prepare('DELETE FROM vector_meta WHERE scope = ?').run(SCOPE);
    db.prepare('DELETE FROM vector_segments WHERE scope = ?').run(SCOPE);
    db.prepare('DELETE FROM vectors WHERE scope = ?').run(SCOPE);
    clearGenerationMeta(db, SCOPE);
}
export function readChunkSyncView(db, version, dim) {
    const meta = metaOf(db);
    if (meta === undefined || meta.version !== version || meta.dim !== dim)
        return undefined;
    const rows = db
        .prepare('SELECT vkey, hash, codes, scale FROM vector_chunk_rows WHERE scope = ? AND generation = ? ORDER BY rowid')
        .all(SCOPE, meta.generation);
    if (rows.length === 0)
        return undefined;
    const keys = [];
    const hashes = [];
    const byKey = new Map();
    for (const row of rows) {
        const key = textish(row['vkey']);
        const raw = row['codes'];
        if (!(raw instanceof Uint8Array))
            continue;
        const bytes = Buffer.from(raw);
        const codes = new Int8Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
        if (codes.length !== VECTOR_DIM)
            continue;
        keys.push(key);
        hashes.push(textish(row['hash']));
        byKey.set(key, { codes, scale: Number(row['scale'] ?? 1) });
    }
    return {
        keys,
        hashes,
        vectorInto: (key, target, offset) => {
            const row = byKey.get(key);
            if (row === undefined)
                return false;
            for (let d = 0; d < VECTOR_DIM; d += 1)
                target[offset + d] = (row.codes[d] ?? 0) * row.scale;
            return true;
        },
    };
}
export function searchChunkRows(db, vector, labels, limit) {
    const meta = metaOf(db);
    if (meta === undefined || meta.version !== CHUNK_INDEX_VERSION || meta.dim !== VECTOR_DIM)
        return [];
    if (vector.length !== VECTOR_DIM)
        return [];
    const wanted = [...new Set(labels)].filter((label) => label >= 0 && label <= 255).slice(0, 16);
    if (wanted.length === 0)
        return [];
    const cap = Math.min(Math.max(limit, 1), 500);
    const placeholders = wanted.map(() => '?').join(', ');
    const rows = db
        .prepare(`SELECT vkey, codes, scale FROM vector_chunk_rows
       WHERE scope = ? AND generation = ? AND label IN (${placeholders})`)
        .all(SCOPE, meta.generation, ...wanted);
    const hits = [];
    const best = new Map();
    for (const row of rows) {
        const raw = row['codes'];
        if (!(raw instanceof Uint8Array))
            continue;
        const bytes = Buffer.from(raw);
        const codes = new Int8Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
        if (codes.length !== VECTOR_DIM)
            continue;
        let score = 0;
        for (let d = 0; d < VECTOR_DIM; d += 1)
            score += (codes[d] ?? 0) * (vector[d] ?? 0);
        const key = baseKeyOf(textish(row['vkey']));
        const normalized = score / (Number(row['scale'] ?? 1) || 1);
        const previous = best.get(key);
        if (previous === undefined || normalized > previous)
            best.set(key, normalized);
    }
    for (const [key, score] of best)
        hits.push({ key, score });
    hits.sort((left, right) => right.score - left.score);
    return hits.slice(0, cap);
}
export function chunkRowsStat(db) {
    const meta = metaOf(db);
    if (meta === undefined)
        return { count: 0, bytes: 0 };
    return {
        count: meta.points,
        ...(meta.builtAt === '' ? {} : { builtAt: meta.builtAt }),
        bytes: Math.max(0, meta.points) * (VECTOR_DIM + 48),
    };
}
export function auditChunkRows(db) {
    const meta = metaOf(db);
    const generation = meta?.generation ?? 0;
    const actual = meta === undefined ? 0 : countOf(db, generation);
    const vectors = db
        .prepare('SELECT count(*) AS c FROM vectors WHERE scope = ? AND generation = ?')
        .get(SCOPE, generation);
    const vectorCount = numberish(vectors?.['c']);
    const expected = meta?.points ?? 0;
    return {
        expected,
        actual,
        vectors: vectorCount,
        ok: expected === actual && vectorCount === 0,
    };
}
