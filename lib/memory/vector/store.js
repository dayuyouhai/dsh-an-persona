import { createHash } from 'node:crypto';
import { VECTOR_DIM } from './embedder.js';
import { bucketOfCodes, indexFromCodes, int8Dot, quantizeMatrix, quantizeRow } from './quantize.js';
import { readVectorMeta } from './meta.js';
import { numField, rebuildSegments, storedVector, textField } from './segments.js';
import { appendAnchor, appendRows } from './append_rows.js';
import { applyChunkRows, auditChunkRows, CHUNK_INDEX_VERSION, chunkRowsReady, chunkRowsStat, clearChunkRows, readChunkSyncView, readChunkMetaView, searchChunkRows, writeChunkRows, } from './chunk_rows.js';
import { clearGenerationMeta, deleteRetiredIndexes, ensureGenerationMeta, pruneGenerations, recordGeneration, retiredIndexes, } from './generation_meta.js';
const INDEX_VERSION = 3;
export const VECTOR_SCOPES = ['chat', 'chunk', 'events', 'mind', 'subjective', 'file', 'learn', 'records'];
export function contentHash(text) {
    return createHash('sha1').update(text).digest('hex').slice(0, 16);
}
function emptyStore() {
    return {
        read: () => undefined,
        write: () => { },
        stat: () => ({ count: 0, bytes: 0 }),
        searchLabels: () => [],
        clear: () => { },
        retired: () => [],
        deleteRetired: () => ({ generations: 0, bytes: 0 }),
        activateModel: () => ({ scopes: 0, points: 0 }),
    };
}
export function createVectorStore(handle) {
    if (handle === undefined)
        return emptyStore();
    const conn = () => handle.db;
    const cache = new Map();
    const decodeBatch = (batch, count) => {
        const out = new Float32Array(count * VECTOR_DIM);
        for (let index = 0; index < count; index += 1) {
            const scale = batch.scales[index] ?? 1;
            for (let d = 0; d < VECTOR_DIM; d += 1)
                out[index * VECTOR_DIM + d] = (batch.codes[index * VECTOR_DIM + d] ?? 0) * scale;
        }
        return out;
    };
    const persist = (scope, meta, data, force) => {
        const count = meta.keys.length;
        const expected = count * VECTOR_DIM;
        if (data instanceof Float32Array && data.length !== expected) {
            throw new Error(`向量长度不符：期望 ${expected}，实际 ${data.length}`);
        }
        const batch = data instanceof Float32Array ? quantizeMatrix(data, count) : data;
        if (batch.codes.length !== expected || batch.scales.length !== count) {
            throw new Error(`量化矩阵长度不符：码 ${batch.codes.length}/${expected}，尺度 ${batch.scales.length}/${count}`);
        }
        if (scope === 'chunk') {
            return writeChunkRows(conn(), meta, data instanceof Float32Array ? data : decodeBatch(batch, count));
        }
        const prevMeta = conn().prepare('SELECT model, generation, built_at, dim FROM vector_meta WHERE scope = ?').get(scope);
        const modelChanged = prevMeta === undefined
            || textField(prevMeta['model']) !== meta.model
            || numField(prevMeta['dim']) !== VECTOR_DIM;
        const previousGeneration = prevMeta === undefined ? 0 : numField(prevMeta['generation']);
        const generation = modelChanged ? previousGeneration + 1 : previousGeneration;
        if (modelChanged && prevMeta !== undefined) {
            recordGeneration(conn(), {
                scope,
                generation: previousGeneration,
                model: textField(prevMeta['model']),
                dim: numField(prevMeta['dim']) || VECTOR_DIM,
                builtAt: textField(prevMeta['built_at']),
            });
        }
        const prev = new Map();
        if (!force && !modelChanged) {
            const rows = conn()
                .prepare('SELECT idx, vkey, hash, label FROM vectors WHERE scope = ? AND generation = ?')
                .all(scope, generation);
            for (const row of rows) {
                prev.set(numField(row['idx']), { key: textField(row['vkey']), hash: textField(row['hash']), label: numField(row['label']) });
            }
        }
        const changed = new Set();
        const upsert = conn().prepare(`INSERT INTO vectors (scope, generation, idx, vkey, hash, vec, label, codes, scale) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(scope, generation, idx) DO UPDATE SET
         vkey = excluded.vkey, hash = excluded.hash, vec = excluded.vec,
         label = excluded.label, codes = excluded.codes, scale = excluded.scale`);
        const empty = Buffer.alloc(0);
        for (let index = 0; index < count; index += 1) {
            const key = meta.keys[index] ?? '';
            const hash = meta.hashes[index] ?? '';
            const label = bucketOfCodes(batch.codes, index * VECTOR_DIM);
            const cached = prev.get(index);
            if (!force && !modelChanged && cached?.key === key && cached?.hash === hash && cached.label === label)
                continue;
            changed.add(label);
            if (cached !== undefined && cached.label !== label)
                changed.add(cached.label);
            const codes = new Uint8Array(batch.codes.buffer, batch.codes.byteOffset + index * VECTOR_DIM, VECTOR_DIM);
            upsert.run(scope, generation, index, key, hash, empty, label, codes, batch.scales[index] ?? 1);
        }
        for (const [index, cached] of prev) {
            if (index >= meta.keys.length)
                changed.add(cached.label);
        }
        conn().prepare('DELETE FROM vectors WHERE scope = ? AND generation = ? AND idx >= ?').run(scope, generation, meta.keys.length);
        const segments = conn()
            .prepare('SELECT count(*) AS c FROM vector_segments WHERE scope = ? AND generation = ?')
            .get(scope, generation);
        rebuildSegments(conn(), scope, generation, force || modelChanged || numField(segments?.['c']) === 0 ? undefined : changed);
        conn().prepare(`INSERT OR REPLACE INTO vector_meta (scope, version, dim, model, built_at, generation, points)
       VALUES (?, ?, ?, ?, ?, ?, ?)`).run(scope, INDEX_VERSION, VECTOR_DIM, meta.model, meta.builtAt, generation, meta.keys.length);
        recordGeneration(conn(), { scope, generation, model: meta.model, dim: VECTOR_DIM, builtAt: meta.builtAt });
        if (modelChanged)
            pruneGenerations(conn(), scope, generation);
        return { changed: true, vacuum: false };
    };
    return {
        read(scope) {
            const metaRow = conn()
                .prepare('SELECT version, dim, model, built_at, generation FROM vector_meta WHERE scope = ?')
                .get(scope);
            if (metaRow === undefined)
                return undefined;
            const version = numField(metaRow['version']);
            const dim = numField(metaRow['dim']);
            if (version !== INDEX_VERSION || dim !== VECTOR_DIM)
                return undefined;
            const builtAt = textField(metaRow['built_at']);
            const model = textField(metaRow['model']);
            const generation = numField(metaRow['generation']);
            const cached = cache.get(scope);
            if (cached !== undefined &&
                cached.meta.builtAt === builtAt &&
                cached.meta.model === model &&
                cached.meta.generation === generation) {
                return cached;
            }
            const rows = conn()
                .prepare('SELECT idx, vkey, hash, codes, scale, vec FROM vectors WHERE scope = ? AND generation = ? ORDER BY idx')
                .all(scope, generation);
            if (rows.length === 0)
                return undefined;
            const keys = [];
            const hashes = [];
            const codes = new Int8Array(rows.length * VECTOR_DIM);
            const scales = new Float32Array(rows.length);
            for (let index = 0; index < rows.length; index += 1) {
                const row = rows[index];
                if (numField(row?.['idx']) !== index)
                    return undefined;
                const raw = row?.['codes'];
                if (raw instanceof Uint8Array && raw.byteLength === VECTOR_DIM) {
                    codes.set(new Int8Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), index * VECTOR_DIM);
                    scales[index] = numField(row?.['scale']) || 1;
                }
                else {
                    const vector = storedVector(row?.['vec']);
                    if (vector === undefined)
                        return undefined;
                    scales[index] = quantizeRow(vector, 0, codes, index * VECTOR_DIM);
                }
                keys.push(textField(row?.['vkey']));
                hashes.push(textField(row?.['hash']));
            }
            const index = {
                meta: { version, dim, model, generation, builtAt, keys, hashes },
                ...indexFromCodes(codes, scales, rows.length),
            };
            cache.set(scope, index);
            return index;
        },
        readForSync(scope) {
            if (scope !== 'chunk')
                return undefined;
            return readChunkSyncView(conn(), CHUNK_INDEX_VERSION, VECTOR_DIM);
        },
        chunkReady: (model) => chunkRowsReady(conn(), model),
        metaOf: (scope) => scope === 'chunk' ? readChunkMetaView(conn()) : readVectorMeta(conn(), scope, INDEX_VERSION, VECTOR_DIM),
        applyChunkBatch: (model, upserts, deletes, builtAt) => {
            cache.delete('chunk');
            return applyChunkRows(conn(), model, upserts, deletes, builtAt);
        },
        appendBatch(scope, meta, batch) {
            if (batch.keys.length === 0)
                return true;
            let appended = false;
            handle.transact(() => {
                const anchor = appendAnchor(conn(), scope, meta.model, INDEX_VERSION);
                if (anchor === undefined)
                    return;
                const labels = appendRows(conn(), scope, anchor.generation, anchor.points, batch);
                rebuildSegments(conn(), scope, anchor.generation, labels);
                conn().prepare('UPDATE vector_meta SET points = ?, built_at = ? WHERE scope = ?').run(anchor.points + batch.keys.length, meta.builtAt, scope);
                recordGeneration(conn(), { scope, generation: anchor.generation, model: meta.model, dim: VECTOR_DIM, builtAt: meta.builtAt });
                appended = true;
            });
            if (appended)
                cache.delete(scope);
            return appended;
        },
        searchLabels(scope, vector, labels, limit = 200) {
            if (scope === 'chunk')
                return searchChunkRows(conn(), vector, labels, limit);
            const metaRow = conn()
                .prepare('SELECT version, dim, model, built_at, generation FROM vector_meta WHERE scope = ?')
                .get(scope);
            if (metaRow === undefined)
                return [];
            if (numField(metaRow['version']) !== INDEX_VERSION || numField(metaRow['dim']) !== VECTOR_DIM)
                return [];
            if (vector.length !== VECTOR_DIM)
                return [];
            const generation = numField(metaRow['generation']);
            const wanted = [...new Set(labels)].filter((label) => label >= 0 && label <= 255).slice(0, 16);
            if (wanted.length === 0)
                return [];
            const cap = Math.min(Math.max(limit, 1), 500);
            const placeholders = wanted.map(() => '?').join(', ');
            const segments = conn()
                .prepare(`SELECT label, count, idxs, keys, codes, scales
           FROM vector_segments WHERE scope = ? AND generation = ? AND label IN (${placeholders})`)
                .all(scope, generation, ...wanted);
            const candidates = [];
            for (const segment of segments) {
                const count = numField(segment['count']);
                const idxsRaw = segment['idxs'];
                const codesRaw = segment['codes'];
                const scalesRaw = segment['scales'];
                if (!(idxsRaw instanceof Uint8Array) || !(codesRaw instanceof Uint8Array) || !(scalesRaw instanceof Uint8Array))
                    continue;
                const idxBytes = Buffer.from(idxsRaw);
                const idxs = new Uint32Array(idxBytes.buffer.slice(idxBytes.byteOffset, idxBytes.byteOffset + idxBytes.byteLength));
                const codeBytes = Buffer.from(codesRaw);
                const codes = new Int8Array(codeBytes.buffer.slice(codeBytes.byteOffset, codeBytes.byteOffset + codeBytes.byteLength));
                const scaleBytes = Buffer.from(scalesRaw);
                const scales = new Float32Array(scaleBytes.buffer.slice(scaleBytes.byteOffset, scaleBytes.byteOffset + scaleBytes.byteLength));
                const keys = textField(segment['keys']).split('\n');
                const safe = Math.min(count, idxs.length, keys.length, scales.length, codes.length / VECTOR_DIM);
                for (let at = 0; at < safe; at += 1) {
                    let score = 0;
                    for (let d = 0; d < VECTOR_DIM; d += 1)
                        score += (codes[at * VECTOR_DIM + d] ?? 0) * (vector[d] ?? 0);
                    candidates.push({ idx: idxs[at] ?? 0, key: keys[at] ?? '', score: score / (scales[at] || 1) });
                }
            }
            if (candidates.length > 0) {
                candidates.sort((left, right) => right.score - left.score);
                const top = candidates.slice(0, Math.min(cap * 2, 400));
                const idxList = top.map((row) => row.idx);
                const exact = new Map();
                if (idxList.length > 0) {
                    const exactRows = conn()
                        .prepare(`SELECT idx, codes, scale FROM vectors WHERE scope = ? AND generation = ? AND idx IN (${idxList.map(() => '?').join(', ')})`)
                        .all(scope, generation, ...idxList);
                    for (const row of exactRows) {
                        const raw = row['codes'];
                        if (!(raw instanceof Uint8Array) || raw.byteLength !== VECTOR_DIM)
                            continue;
                        exact.set(numField(row['idx']), {
                            codes: new Int8Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)),
                            scale: numField(row['scale']) || 1,
                        });
                    }
                }
                const hits = top.map((row) => {
                    const stored = exact.get(row.idx);
                    if (stored === undefined)
                        return { key: row.key, score: row.score };
                    return { key: row.key, score: stored.scale * int8Dot(stored.codes, 0, vector) };
                });
                hits.sort((left, right) => right.score - left.score);
                return hits.slice(0, cap);
            }
            const rows = conn()
                .prepare(`SELECT vkey, vec, codes, scale FROM vectors WHERE scope = ? AND generation = ? AND label IN (${placeholders})`)
                .all(scope, generation, ...wanted);
            const hits = [];
            for (const row of rows) {
                const raw = row['codes'];
                let score;
                if (raw instanceof Uint8Array && raw.byteLength === VECTOR_DIM) {
                    const codes = new Int8Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
                    score = (numField(row['scale']) || 1) * int8Dot(codes, 0, vector);
                }
                else {
                    const stored = storedVector(row['vec']);
                    if (stored === undefined)
                        continue;
                    let dot = 0;
                    for (let d = 0; d < VECTOR_DIM; d += 1)
                        dot += (vector[d] ?? 0) * (stored[d] ?? 0);
                    score = dot;
                }
                hits.push({ key: textField(row['vkey']), score });
            }
            hits.sort((left, right) => right.score - left.score);
            return hits.slice(0, cap);
        },
        write(scope, meta, data) {
            let vacuum = false;
            handle.transact(() => {
                vacuum = persist(scope, meta, data, false).vacuum;
            });
            if (vacuum) {
                try {
                    conn().exec('VACUUM');
                }
                catch {
                }
            }
            cache.delete(scope);
        },
        audit(scope) {
            if (scope === 'chunk')
                return auditChunkRows(conn());
            const meta = conn()
                .prepare('SELECT generation, points FROM vector_meta WHERE scope = ?')
                .get(scope);
            const generation = numField(meta?.['generation']);
            const expected = numField(meta?.['points']);
            const vectors = conn()
                .prepare('SELECT count(*) AS c FROM vectors WHERE scope = ? AND generation = ?')
                .get(scope, generation);
            const vectorCount = numField(vectors?.['c']);
            return {
                expected,
                actual: vectorCount,
                vectors: vectorCount,
                ok: expected === vectorCount,
            };
        },
        stat(scope) {
            if (scope === 'chunk')
                return chunkRowsStat(conn());
            const row = conn()
                .prepare('SELECT (SELECT count(*) FROM vectors WHERE scope = ?1 AND generation = coalesce((SELECT generation FROM vector_meta WHERE scope = ?1), 0)) AS c, (SELECT built_at FROM vector_meta WHERE scope = ?1) AS built')
                .get(scope);
            const count = numField(row?.['c']);
            const builtAt = textField(row?.['built']);
            return { count, ...(builtAt === '' ? {} : { builtAt }), bytes: count * (VECTOR_DIM + 40) };
        },
        clear(scope) {
            handle.transact(() => {
                if (scope === 'chunk')
                    clearChunkRows(conn());
                else {
                    conn().prepare('DELETE FROM vectors WHERE scope = ?').run(scope);
                    conn().prepare('DELETE FROM vector_segments WHERE scope = ?').run(scope);
                    conn().prepare('DELETE FROM vector_meta WHERE scope = ?').run(scope);
                }
                clearGenerationMeta(conn(), scope);
            });
            cache.delete(scope);
        },
        retired: () => retiredIndexes(conn()),
        activateModel(model) {
            ensureGenerationMeta(conn());
            let scopes = 0;
            let points = 0;
            handle.transact(() => {
                const rows = conn()
                    .prepare('SELECT scope, generation, model, dim, points FROM vector_meta')
                    .all();
                for (const row of rows) {
                    const scope = textField(row['scope']);
                    if (!VECTOR_SCOPES.includes(scope))
                        continue;
                    const current = numField(row['generation']);
                    if (textField(row['model']) === model && numField(row['dim']) === VECTOR_DIM)
                        continue;
                    const target = conn()
                        .prepare('SELECT generation, built_at FROM vector_generation_meta WHERE scope = ? AND model = ? AND dim = ? AND generation <> ? ORDER BY generation DESC LIMIT 1')
                        .get(scope, model, VECTOR_DIM, current);
                    const table = scope === 'chunk' ? 'vector_chunk_rows' : 'vectors';
                    const countRow = conn()
                        .prepare(`SELECT count(*) AS c FROM ${table} WHERE scope = ? AND generation = ?`)
                        .get(scope, target === undefined ? -1 : numField(target['generation']));
                    const count = numField(countRow?.['c']);
                    if (target === undefined || count === 0) {
                        if (numField(row['points']) > 0)
                            throw new Error(`retired-incomplete:${scope}`);
                        continue;
                    }
                    conn()
                        .prepare('UPDATE vector_meta SET generation = ?, model = ?, dim = ?, built_at = ?, points = ?, source_hash = ? WHERE scope = ?')
                        .run(numField(target['generation']), model, VECTOR_DIM, textField(target['built_at']), count, '', scope);
                    scopes += 1;
                    points += count;
                }
            });
            if (scopes === 0)
                throw new Error('retired-missing');
            cache.clear();
            return { scopes, points };
        },
        deleteRetired() {
            let result = { generations: 0, bytes: 0 };
            handle.transact(() => {
                result = deleteRetiredIndexes(conn());
            });
            cache.clear();
            return result;
        },
    };
}
