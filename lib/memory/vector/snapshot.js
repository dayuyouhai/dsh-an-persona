import { indexFromCodes } from './quantize.js';
const FRAGMENT = 1024;
const DDL_META = `CREATE TABLE IF NOT EXISTS vector_snapshot_meta (
  scope TEXT NOT NULL,
  generation INTEGER NOT NULL,
  version INTEGER NOT NULL,
  dim INTEGER NOT NULL,
  model TEXT NOT NULL,
  points INTEGER NOT NULL,
  built_at TEXT NOT NULL,
  fragments INTEGER NOT NULL,
  per_fragment INTEGER NOT NULL,
  PRIMARY KEY (scope, generation)
)`;
const DDL_FRAGMENT = `CREATE TABLE IF NOT EXISTS vector_snapshot (
  scope TEXT NOT NULL,
  generation INTEGER NOT NULL,
  seq INTEGER NOT NULL,
  points INTEGER NOT NULL,
  payload BLOB NOT NULL,
  PRIMARY KEY (scope, generation, seq)
)`;
const MAGIC = 'DSV3';
const HEADER = 28;
const ENSURED = new WeakSet();
function hasGenerationColumn(db, table) {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all()
        .map((row) => String(row['name'] ?? ''));
    return cols.length === 0 || cols.includes('generation');
}
export function ensureVectorSnapshot(db) {
    if (ENSURED.has(db))
        return;
    if (!hasGenerationColumn(db, 'vector_snapshot_meta') || !hasGenerationColumn(db, 'vector_snapshot')) {
        db.exec('DROP TABLE IF EXISTS vector_snapshot_meta');
        db.exec('DROP TABLE IF EXISTS vector_snapshot');
    }
    db.exec(DDL_META);
    db.exec(DDL_FRAGMENT);
    ENSURED.add(db);
}
function align4(value) {
    return Math.ceil(value / 4) * 4;
}
function readMeta(db, scope, generation) {
    ensureVectorSnapshot(db);
    const row = db
        .prepare('SELECT version, dim, model, generation, points, built_at, fragments, per_fragment FROM vector_snapshot_meta WHERE scope = ? AND generation = ?')
        .get(scope, generation);
    if (row === undefined)
        return undefined;
    return {
        version: Number(row['version'] ?? 0),
        dim: Number(row['dim'] ?? 0),
        model: String(row['model'] ?? ''),
        generation: Number(row['generation'] ?? 0),
        points: Number(row['points'] ?? 0),
        builtAt: String(row['built_at'] ?? ''),
        fragments: Number(row['fragments'] ?? 0),
        perFragment: Number(row['per_fragment'] ?? 0),
    };
}
export function listSnapshotGenerations(db, scope) {
    ensureVectorSnapshot(db);
    const rows = db
        .prepare('SELECT generation, model, dim, points, built_at, fragments FROM vector_snapshot_meta WHERE scope = ? ORDER BY generation')
        .all(scope);
    return rows.map((row) => ({
        generation: Number(row['generation'] ?? 0),
        model: String(row['model'] ?? ''),
        dim: Number(row['dim'] ?? 0),
        points: Number(row['points'] ?? 0),
        builtAt: String(row['built_at'] ?? ''),
        fragments: Number(row['fragments'] ?? 0),
    }));
}
function encodeFragment(codes, scales, keys, hashes, dim) {
    const count = keys.length;
    if (hashes.length !== count || scales.length !== count || codes.length !== count * dim) {
        throw new Error(`快照片长度不符：keys ${count}，hashes ${hashes.length}，scales ${scales.length}，codes ${codes.length}`);
    }
    const keysBuf = Buffer.from(JSON.stringify(keys), 'utf8');
    const hashesBuf = Buffer.from(JSON.stringify(hashes), 'utf8');
    const codesBytes = codes.byteLength;
    const scalesBytes = scales.byteLength;
    const scalesAt = HEADER + align4(codesBytes);
    const keysAt = scalesAt + scalesBytes;
    const hashesAt = keysAt + keysBuf.length;
    const out = Buffer.allocUnsafe(hashesAt + hashesBuf.length);
    out.write(MAGIC, 0, 'latin1');
    out.writeUInt32LE(count, 4);
    out.writeUInt32LE(dim, 8);
    out.writeUInt32LE(codesBytes, 12);
    out.writeUInt32LE(scalesBytes, 16);
    out.writeUInt32LE(keysBuf.length, 20);
    out.writeUInt32LE(hashesBuf.length, 24);
    out.set(new Uint8Array(codes.buffer, codes.byteOffset, codes.byteLength), HEADER);
    out.set(new Uint8Array(scales.buffer, scales.byteOffset, scales.byteLength), scalesAt);
    keysBuf.copy(out, keysAt);
    hashesBuf.copy(out, hashesAt);
    return out;
}
function parseJsonArray(text) {
    try {
        const raw = JSON.parse(text);
        return Array.isArray(raw) ? raw.map((item) => (typeof item === 'string' ? item : '')) : undefined;
    }
    catch {
        return undefined;
    }
}
function decodeFragment(payload) {
    if (payload.byteLength < HEADER)
        return undefined;
    const view = Buffer.from(payload.buffer, payload.byteOffset, payload.byteLength);
    if (view.toString('latin1', 0, 4) !== MAGIC)
        return undefined;
    const count = view.readUInt32LE(4);
    const dim = view.readUInt32LE(8);
    const codesBytes = view.readUInt32LE(12);
    const scalesBytes = view.readUInt32LE(16);
    const keysBytes = view.readUInt32LE(20);
    const hashesBytes = view.readUInt32LE(24);
    if (codesBytes !== count * dim || scalesBytes !== count * 4)
        return undefined;
    const scalesAt = HEADER + align4(codesBytes);
    const keysAt = scalesAt + scalesBytes;
    const hashesAt = keysAt + keysBytes;
    if (hashesAt + hashesBytes !== payload.byteLength)
        return undefined;
    const codes = new Int8Array(payload.buffer, payload.byteOffset + HEADER, codesBytes);
    const scaleBytes = payload.slice(scalesAt, scalesAt + scalesBytes);
    const scales = new Float32Array(scaleBytes.buffer, 0, count);
    const keys = parseJsonArray(Buffer.from(payload.buffer, payload.byteOffset + keysAt, keysBytes).toString('utf8'));
    const hashes = parseJsonArray(Buffer.from(payload.buffer, payload.byteOffset + hashesAt, hashesBytes).toString('utf8'));
    if (keys === undefined || hashes === undefined)
        return undefined;
    if (keys.length !== count || hashes.length !== count)
        return undefined;
    return { count, codes, scales, keys, hashes };
}
function writeFragment(db, scope, generation, seq, frag, dim) {
    const payload = encodeFragment(frag.codes, frag.scales, frag.keys, frag.hashes, dim);
    db.prepare('INSERT OR REPLACE INTO vector_snapshot (scope, generation, seq, points, payload) VALUES (?, ?, ?, ?, ?)').run(scope, generation, seq, frag.count, payload);
}
function writeMeta(db, scope, head, points, fragments) {
    db.prepare(`INSERT OR REPLACE INTO vector_snapshot_meta
       (scope, generation, version, dim, model, points, built_at, fragments, per_fragment)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(scope, head.generation, head.version, head.dim, head.model, points, head.builtAt, fragments, FRAGMENT);
}
function readFragmentRow(db, scope, generation, seq) {
    const row = db
        .prepare('SELECT points, payload FROM vector_snapshot WHERE scope = ? AND generation = ? AND seq = ?')
        .get(scope, generation, seq);
    if (row === undefined)
        return undefined;
    const payload = row['payload'];
    if (!(payload instanceof Uint8Array))
        return undefined;
    const frag = decodeFragment(payload);
    if (frag === undefined)
        return undefined;
    if (Number(row['points'] ?? -1) !== frag.count)
        return undefined;
    return { points: frag.count, frag };
}
export function readSnapshotIndex(db, scope, expect) {
    try {
        return readSnapshotIndexUnsafe(db, scope, expect);
    }
    catch {
        return undefined;
    }
}
function readSnapshotIndexUnsafe(db, scope, expect) {
    const meta = readMeta(db, scope, expect.generation);
    if (meta === undefined)
        return undefined;
    if (meta.version !== expect.version ||
        meta.dim !== expect.dim ||
        meta.model !== expect.model ||
        meta.points !== expect.points ||
        (expect.builtAt !== undefined && meta.builtAt !== expect.builtAt)) {
        return undefined;
    }
    if (meta.perFragment !== FRAGMENT)
        return undefined;
    if (meta.points === 0)
        return undefined;
    const rows = db
        .prepare('SELECT seq, points, payload FROM vector_snapshot WHERE scope = ? AND generation = ? ORDER BY seq')
        .all(scope, expect.generation);
    if (rows.length !== meta.fragments)
        return undefined;
    const codes = new Int8Array(meta.points * meta.dim);
    const scales = new Float32Array(meta.points);
    const keys = [];
    const hashes = [];
    let cursor = 0;
    for (let index = 0; index < rows.length; index += 1) {
        if (Number(rows[index]?.['seq'] ?? -1) !== index)
            return undefined;
        const decoded = decodeFragment(rows[index]?.['payload']);
        if (decoded === undefined)
            return undefined;
        if (Number(rows[index]?.['points'] ?? -1) !== decoded.count)
            return undefined;
        const expected = index === rows.length - 1 ? meta.points - cursor : FRAGMENT;
        if (decoded.count !== expected)
            return undefined;
        if (cursor + decoded.count > meta.points)
            return undefined;
        codes.set(decoded.codes, cursor * meta.dim);
        scales.set(decoded.scales, cursor);
        cursor += decoded.count;
        for (const key of decoded.keys)
            keys.push(key);
        for (const hash of decoded.hashes)
            hashes.push(hash);
    }
    if (cursor !== meta.points)
        return undefined;
    return {
        meta: { version: meta.version, dim: meta.dim, model: meta.model, generation: meta.generation, builtAt: meta.builtAt, keys, hashes },
        ...indexFromCodes(codes, scales, meta.points, meta.dim),
    };
}
export function writeSnapshotIndex(db, scope, index) {
    if (index.codes === undefined || index.scales === undefined)
        return;
    const { meta, codes, scales } = index;
    const dim = meta.dim;
    const generation = meta.generation ?? 0;
    ensureVectorSnapshot(db);
    db.prepare('DELETE FROM vector_snapshot WHERE scope = ? AND generation = ?').run(scope, generation);
    let seq = 0;
    for (let start = 0; start < meta.keys.length; start += FRAGMENT) {
        const end = Math.min(start + FRAGMENT, meta.keys.length);
        writeFragment(db, scope, generation, seq, {
            count: end - start,
            codes: codes.subarray(start * dim, end * dim),
            scales: scales.subarray(start, end),
            keys: meta.keys.slice(start, end),
            hashes: meta.hashes.slice(start, end),
        }, dim);
        seq += 1;
    }
    writeMeta(db, scope, { version: meta.version, dim, model: meta.model, generation, builtAt: meta.builtAt }, meta.keys.length, seq);
}
export function appendSnapshotIndex(db, scope, meta, start, batch) {
    const current = readMeta(db, scope, meta.generation);
    if (current === undefined)
        return false;
    if (current.perFragment !== FRAGMENT)
        return false;
    if (current.points !== start)
        return false;
    if (current.fragments === 0)
        return false;
    const tail = readFragmentRow(db, scope, meta.generation, current.fragments - 1);
    if (tail === undefined)
        return false;
    const tailCount = current.points - (current.fragments - 1) * FRAGMENT;
    if (tailCount <= 0 || tailCount > FRAGMENT)
        return false;
    if (tail.points !== tailCount)
        return false;
    const dim = current.dim;
    const total = tail.frag.count + batch.keys.length;
    const codes = new Int8Array(total * dim);
    codes.set(tail.frag.codes, 0);
    codes.set(batch.codes, tail.frag.count * dim);
    const scales = new Float32Array(total);
    scales.set(tail.frag.scales, 0);
    scales.set(batch.scales, tail.frag.count);
    const keys = [...tail.frag.keys, ...batch.keys];
    const hashes = [...tail.frag.hashes, ...batch.hashes];
    const baseSeq = current.fragments - 1;
    db.prepare('DELETE FROM vector_snapshot WHERE scope = ? AND generation = ? AND seq >= ?').run(scope, meta.generation, baseSeq);
    let seq = baseSeq;
    for (let offset = 0; offset < total; offset += FRAGMENT) {
        const end = Math.min(offset + FRAGMENT, total);
        writeFragment(db, scope, meta.generation, seq, {
            count: end - offset,
            codes: codes.subarray(offset * dim, end * dim),
            scales: scales.subarray(offset, end),
            keys: keys.slice(offset, end),
            hashes: hashes.slice(offset, end),
        }, dim);
        seq += 1;
    }
    writeMeta(db, scope, {
        version: current.version,
        dim: current.dim,
        model: meta.model,
        generation: meta.generation,
        builtAt: meta.builtAt,
    }, start + batch.keys.length, seq);
    return true;
}
export function clearSnapshot(db, scope, generation) {
    ensureVectorSnapshot(db);
    if (generation === undefined) {
        db.prepare('DELETE FROM vector_snapshot WHERE scope = ?').run(scope);
        db.prepare('DELETE FROM vector_snapshot_meta WHERE scope = ?').run(scope);
        return;
    }
    db.prepare('DELETE FROM vector_snapshot WHERE scope = ? AND generation = ?').run(scope, generation);
    db.prepare('DELETE FROM vector_snapshot_meta WHERE scope = ? AND generation = ?').run(scope, generation);
}
