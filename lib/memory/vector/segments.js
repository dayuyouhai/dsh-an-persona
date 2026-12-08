import { VECTOR_DIM } from './embedder.js';
import { quantizeRow } from './quantize.js';
export function textField(value) {
    return typeof value === 'string' ? value : '';
}
export function numField(value) {
    if (typeof value === 'number')
        return value;
    if (typeof value === 'bigint')
        return Number(value);
    return 0;
}
export function storedVector(raw) {
    if (!(raw instanceof Uint8Array))
        return undefined;
    const bytes = Buffer.from(raw);
    if (bytes.byteLength !== VECTOR_DIM * 4)
        return undefined;
    return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}
export function rebuildSegments(db, scope, generation, labels) {
    if (labels === undefined) {
        db.prepare('DELETE FROM vector_segments WHERE scope = ? AND generation = ?').run(scope, generation);
    }
    const targets = labels === undefined
        ? db
            .prepare('SELECT DISTINCT label FROM vectors WHERE scope = ? AND generation = ?')
            .all(scope, generation).map((row) => numField(row['label']))
        : [...labels];
    const insert = db.prepare(`INSERT OR REPLACE INTO vector_segments (scope, generation, label, count, idxs, keys, hashes, codes, scales)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const label of targets) {
        db.prepare('DELETE FROM vector_segments WHERE scope = ? AND generation = ? AND label = ?').run(scope, generation, label);
        const rows = db
            .prepare('SELECT idx, vkey, hash, vec, codes, scale FROM vectors WHERE scope = ? AND generation = ? AND label = ? ORDER BY idx')
            .all(scope, generation, label);
        if (rows.length === 0)
            continue;
        const idxs = new Uint32Array(rows.length);
        const codes = new Int8Array(rows.length * VECTOR_DIM);
        const scales = new Float32Array(rows.length);
        const keys = [];
        const hashes = [];
        for (let at = 0; at < rows.length; at += 1) {
            const row = rows[at];
            idxs[at] = numField(row?.['idx']);
            keys.push(textField(row?.['vkey']));
            hashes.push(textField(row?.['hash']));
            const raw = row?.['codes'];
            if (raw instanceof Uint8Array && raw.byteLength === VECTOR_DIM) {
                codes.set(new Int8Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), at * VECTOR_DIM);
                scales[at] = numField(row?.['scale']) || 1;
                continue;
            }
            const vector = storedVector(row?.['vec']);
            if (vector === undefined)
                throw new Error('向量段构建读到坏行');
            scales[at] = quantizeRow(vector, 0, codes, at * VECTOR_DIM);
        }
        insert.run(scope, generation, label, rows.length, Buffer.from(idxs.buffer), keys.join('\n'), hashes.join('\n'), Buffer.from(codes.buffer), Buffer.from(scales.buffer));
    }
}
