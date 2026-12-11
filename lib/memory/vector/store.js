import { createHash } from 'node:crypto';
import { VECTOR_DIM } from './embedder.js';
import { bucketOfCodes, indexFromCodes, int8Dot, quantizeMatrix, quantizeRow } from './quantize.js';
import { readVectorMeta } from './meta.js';
import { numField, rebuildSegments, storedVector, textField } from './segments.js';
import { appendAnchor, appendRows } from './append_rows.js';
import { appendSnapshotIndex, clearSnapshot, listSnapshotGenerations, readSnapshotIndex, writeSnapshotIndex, } from './snapshot.js';
import { applyChunkRows, auditChunkRows, CHUNK_INDEX_VERSION, chunkRowsReady, chunkRowsStat, clearChunkRows, readChunkSyncView, searchChunkRows, writeChunkRows, } from './chunk_rows.js';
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
    };
}
export function createVectorStore(handle) {
    if (handle === undefined)
        return emptyStore();
    const conn = () => handle.db;
    const cache = new Map();
    const decodeBatch = (batch, count, dim) => {
        const out = new Float32Array(count * dim);
        for (let index = 0; index < count; index += 1) {
            const scale = batch.scales[index] ?? 1;
            for (let d = 0; d < dim; d += 1)
                out[index * dim + d] = (batch.codes[index * dim + d] ?? 0) * scale;
        }
        return out;
    };
    const persist = (scope, meta, data, force) => {
        const dim = meta.dim;
        const count = meta.keys.length;
        const expected = count * dim;
        if (data instanceof Float32Array && data.length !== expected) {
            throw new Error(`向量长度不符：期望 ${expected}，实际 ${data.length}`);
        }
        const batch = data instanceof Float32Array ? quantizeMatrix(data, count, dim) : data;
        if (batch.codes.length !== expected || batch.scales.length !== count) {
            throw new Error(`量化矩阵长度不符：码 ${batch.codes.length}/${expected}，尺度 ${batch.scales.length}/${count}`);
        }
        if (scope === 'chunk') {
            return { ...writeChunkRows(conn(), meta, data instanceof Float32Array ? data : decodeBatch(batch, count, dim)) };
        }
        const prevMeta = conn().prepare('SELECT model, dim, generation FROM vector_meta WHERE scope = ?').get(scope);
        const spaceChanged = prevMeta === undefined ||
            textField(prevMeta['model']) !== meta.model ||
            numField(prevMeta['dim']) !== dim;
        const previousGeneration = prevMeta === undefined ? 0 : numField(prevMeta['generation']);
        const generation = spaceChanged ? previousGeneration + 1 : previousGeneration;
        const prev = new Map();
        if (!force && !spaceChanged) {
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
            const label = bucketOfCodes(batch.codes, index * dim);
            const cached = prev.get(index);
            if (!force && !spaceChanged && cached?.key === key && cached?.hash === hash && cached.label === label)
                continue;
            changed.add(label);
            if (cached !== undefined && cached.label !== label)
                changed.add(cached.label);
            const codes = new Uint8Array(batch.codes.buffer, batch.codes.byteOffset + index * dim, dim);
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
        rebuildSegments(conn(), scope, generation, dim, force || spaceChanged || numField(segments?.['c']) === 0 ? undefined : changed);
        conn().prepare(`INSERT OR REPLACE INTO vector_meta (scope, version, dim, model, built_at, generation, points)
       VALUES (?, ?, ?, ?, ?, ?, ?)`).run(scope, INDEX_VERSION, dim, meta.model, meta.builtAt, generation, meta.keys.length);
        return { changed: true, vacuum: false, matrix: batch, generation };
    };
    const extendSnapshot = (scope, meta, start, batch) => {
        return appendSnapshotIndex(conn(), scope, meta, start, batch);
    };
    const clearScope = (scope) => {
        handle.transact(() => {
            if (scope === 'chunk')
                clearChunkRows(conn());
            else {
                conn().prepare('DELETE FROM vectors WHERE scope = ?').run(scope);
                conn().prepare('DELETE FROM vector_segments WHERE scope = ?').run(scope);
                conn().prepare('DELETE FROM vector_meta WHERE scope = ?').run(scope);
            }
            clearSnapshot(conn(), scope);
        });
        cache.delete(scope);
    };
    const DELETE_BATCH = 400;
    const deleteBatched = async (table, scope, keepGeneration, yieldTo) => {
        const where = keepGeneration === undefined ? 'scope = ?' : 'scope = ? AND generation <> ?';
        const params = keepGeneration === undefined ? [scope] : [scope, keepGeneration];
        for (;;) {
            const rows = conn()
                .prepare(`SELECT rowid AS rid FROM ${table} WHERE ${where} LIMIT ${DELETE_BATCH}`)
                .all(...params);
            if (rows.length === 0)
                return;
            const ids = rows.map((row) => Number(row['rid']));
            const sql = `DELETE FROM ${table} WHERE rowid IN (${ids.map(() => '?').join(',')})`;
            handle.transact(() => {
                conn().prepare(sql).run(...ids);
            });
            await yieldTo();
        }
    };
    const pruneTarget = (scope, keepModel) => {
        const meta = conn()
            .prepare('SELECT model, generation FROM vector_meta WHERE scope = ?')
            .get(scope);
        if (meta === undefined)
            return {};
        if (keepModel !== undefined && textField(meta['model']) !== keepModel) {
            return { skipped: '这一域仍在使用旧来源索引，等自动重建完成后再删' };
        }
        return { generation: numField(meta['generation']) };
    };
    const oldRowCount = (scope, generation) => numField((scope === 'chunk'
        ? conn().prepare('SELECT count(*) AS c FROM vectors WHERE scope = ?').get(scope)
        : conn().prepare('SELECT count(*) AS c FROM vectors WHERE scope = ? AND generation <> ?').get(scope, generation))?.['c']);
    const clearOldSnapshots = (scope, keepGeneration) => {
        const olds = listSnapshotGenerations(conn(), scope).filter((row) => row.generation !== keepGeneration);
        if (olds.length === 0)
            return;
        handle.transact(() => {
            for (const row of olds)
                clearSnapshot(conn(), scope, row.generation);
        });
    };
    return {
        read(scope) {
            const metaRow = conn()
                .prepare('SELECT version, dim, model, built_at, generation, points FROM vector_meta WHERE scope = ?')
                .get(scope);
            if (metaRow === undefined)
                return undefined;
            const version = numField(metaRow['version']);
            const dim = numField(metaRow['dim']);
            if (version !== INDEX_VERSION)
                return undefined;
            const builtAt = textField(metaRow['built_at']);
            const model = textField(metaRow['model']);
            const generation = numField(metaRow['generation']);
            const points = numField(metaRow['points']);
            const cached = cache.get(scope);
            if (cached !== undefined &&
                cached.meta.builtAt === builtAt &&
                cached.meta.model === model &&
                cached.meta.dim === dim &&
                cached.meta.generation === generation &&
                cached.meta.keys.length === points) {
                return cached;
            }
            const liveRows = numField(conn().prepare('SELECT count(*) AS n FROM vectors WHERE scope = ? AND generation = ?').get(scope, generation)?.['n']);
            const snapshot = liveRows === points
                ? readSnapshotIndex(conn(), scope, { version, dim, model, generation, points, builtAt })
                : undefined;
            if (snapshot !== undefined) {
                cache.set(scope, snapshot);
                return snapshot;
            }
            const rows = conn()
                .prepare('SELECT idx, vkey, hash, codes, scale, vec FROM vectors WHERE scope = ? AND generation = ? ORDER BY idx')
                .all(scope, generation);
            if (rows.length === 0)
                return undefined;
            const keys = [];
            const hashes = [];
            const codes = new Int8Array(rows.length * dim);
            const scales = new Float32Array(rows.length);
            for (let index = 0; index < rows.length; index += 1) {
                const row = rows[index];
                if (numField(row?.['idx']) !== index)
                    return undefined;
                const raw = row?.['codes'];
                if (raw instanceof Uint8Array && raw.byteLength === dim) {
                    codes.set(new Int8Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), index * dim);
                    scales[index] = numField(row?.['scale']) || 1;
                }
                else {
                    const vector = storedVector(row?.['vec'], dim);
                    if (vector === undefined)
                        return undefined;
                    scales[index] = quantizeRow(vector, 0, codes, index * dim, dim);
                }
                keys.push(textField(row?.['vkey']));
                hashes.push(textField(row?.['hash']));
            }
            const index = {
                meta: { version, dim, model, generation, builtAt, keys, hashes },
                ...indexFromCodes(codes, scales, rows.length, dim),
            };
            cache.set(scope, index);
            try {
                writeSnapshotIndex(conn(), scope, index);
            }
            catch {
            }
            return index;
        },
        readForSync(scope) {
            if (scope !== 'chunk')
                return undefined;
            return readChunkSyncView(conn(), CHUNK_INDEX_VERSION);
        },
        chunkReady: (model) => chunkRowsReady(conn(), model),
        metaOf: (scope) => readVectorMeta(conn(), scope, INDEX_VERSION),
        applyChunkBatch: (model, dim, upserts, deletes, builtAt) => {
            cache.delete('chunk');
            return applyChunkRows(conn(), model, dim, upserts, deletes, builtAt);
        },
        appendBatch(scope, meta, batch) {
            if (batch.keys.length === 0)
                return true;
            let appended = false;
            handle.transact(() => {
                const anchor = appendAnchor(conn(), scope, meta.model, INDEX_VERSION);
                if (anchor === undefined)
                    return;
                const labels = appendRows(conn(), scope, anchor.generation, anchor.points, batch, meta.dim);
                rebuildSegments(conn(), scope, anchor.generation, meta.dim, labels);
                conn().prepare('UPDATE vector_meta SET points = ?, built_at = ? WHERE scope = ?').run(anchor.points + batch.keys.length, meta.builtAt, scope);
                appended = true;
                try {
                    if (!extendSnapshot(scope, { ...meta, generation: anchor.generation }, anchor.points, batch))
                        clearSnapshot(conn(), scope);
                }
                catch {
                    try {
                        clearSnapshot(conn(), scope);
                    }
                    catch {
                    }
                }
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
            const dim = numField(metaRow['dim']);
            if (numField(metaRow['version']) !== INDEX_VERSION)
                return [];
            if (vector.length !== dim)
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
                const safe = Math.min(count, idxs.length, keys.length, scales.length, codes.length / dim);
                for (let at = 0; at < safe; at += 1) {
                    let score = 0;
                    for (let d = 0; d < dim; d += 1)
                        score += (codes[at * dim + d] ?? 0) * (vector[d] ?? 0);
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
                        if (!(raw instanceof Uint8Array) || raw.byteLength !== dim)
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
                    return { key: row.key, score: stored.scale * int8Dot(stored.codes, 0, vector, dim) };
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
                if (raw instanceof Uint8Array && raw.byteLength === dim) {
                    const codes = new Int8Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
                    score = (numField(row['scale']) || 1) * int8Dot(codes, 0, vector, dim);
                }
                else {
                    const stored = storedVector(row['vec'], dim);
                    if (stored === undefined)
                        continue;
                    let dot = 0;
                    for (let d = 0; d < dim; d += 1)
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
                const result = persist(scope, meta, data, false);
                vacuum = result.vacuum;
                if (scope !== 'chunk' && result.matrix !== undefined) {
                    try {
                        writeSnapshotIndex(conn(), scope, {
                            meta: {
                                version: INDEX_VERSION,
                                dim: meta.dim,
                                model: meta.model,
                                generation: result.generation ?? 0,
                                builtAt: meta.builtAt,
                                keys: meta.keys,
                                hashes: meta.hashes,
                            },
                            codes: result.matrix.codes,
                            scales: result.matrix.scales,
                        });
                    }
                    catch {
                    }
                }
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
                .prepare(`SELECT (SELECT count(*) FROM vectors WHERE scope = ?1 AND generation = coalesce((SELECT generation FROM vector_meta WHERE scope = ?1), 0)) AS c,
                  (SELECT built_at FROM vector_meta WHERE scope = ?1) AS built,
                  (SELECT dim FROM vector_meta WHERE scope = ?1) AS dim`)
                .get(scope);
            const count = numField(row?.['c']);
            const builtAt = textField(row?.['built']);
            const dim = numField(row?.['dim']) || VECTOR_DIM;
            return { count, ...(builtAt === '' ? {} : { builtAt }), bytes: count * (dim + 40) };
        },
        clear(scope) {
            clearScope(scope);
        },
        reattach(scope, model, dim) {
            if (scope === 'chunk')
                return false;
            const gens = listSnapshotGenerations(conn(), scope);
            const target = gens.find((row) => row.model === model && row.dim === dim);
            if (target === undefined)
                return false;
            const rows = numField(conn().prepare('SELECT count(*) AS n FROM vectors WHERE scope = ? AND generation = ?').get(scope, target.generation)?.['n']);
            if (rows !== target.points)
                return false;
            const index = readSnapshotIndex(conn(), scope, {
                version: INDEX_VERSION,
                dim,
                model,
                generation: target.generation,
                points: target.points,
            });
            if (index === undefined)
                return false;
            handle.transact(() => {
                conn().prepare(`INSERT OR REPLACE INTO vector_meta (scope, version, dim, model, built_at, generation, points)
           VALUES (?, ?, ?, ?, ?, ?, ?)`).run(scope, INDEX_VERSION, dim, model, target.builtAt, target.generation, target.points);
            });
            cache.set(scope, index);
            return true;
        },
        pruneOld(scope, keepModel) {
            const target = pruneTarget(scope, keepModel);
            if (target.generation === undefined)
                return { removed: 0, skipped: target.skipped };
            const generation = target.generation;
            const before = oldRowCount(scope, generation);
            handle.transact(() => {
                if (scope === 'chunk') {
                    conn().prepare('DELETE FROM vectors WHERE scope = ?').run(scope);
                    conn().prepare('DELETE FROM vector_segments WHERE scope = ?').run(scope);
                }
                else {
                    conn().prepare('DELETE FROM vectors WHERE scope = ? AND generation <> ?').run(scope, generation);
                    conn().prepare('DELETE FROM vector_segments WHERE scope = ? AND generation <> ?').run(scope, generation);
                }
            });
            clearOldSnapshots(scope, scope === 'chunk' ? undefined : generation);
            const after = oldRowCount(scope, generation);
            return after === 0
                ? { removed: before }
                : { removed: before - after, error: `还剩 ${after} 行没删掉` };
        },
        async pruneOldBatched(scope, keepModel, yieldTo) {
            const target = pruneTarget(scope, keepModel);
            if (target.generation === undefined)
                return { removed: 0, skipped: target.skipped };
            const generation = target.generation;
            const before = oldRowCount(scope, generation);
            if (scope === 'chunk') {
                await deleteBatched('vectors', scope, undefined, yieldTo);
                await deleteBatched('vector_segments', scope, undefined, yieldTo);
            }
            else {
                await deleteBatched('vectors', scope, generation, yieldTo);
                await deleteBatched('vector_segments', scope, generation, yieldTo);
            }
            clearOldSnapshots(scope, scope === 'chunk' ? undefined : generation);
            const after = oldRowCount(scope, generation);
            return after === 0
                ? { removed: before }
                : { removed: before - after, error: `还剩 ${after} 行没删掉` };
        },
        pruneOldAll() {
            for (const scope of VECTOR_SCOPES)
                this.pruneOld?.(scope);
        },
    };
}
