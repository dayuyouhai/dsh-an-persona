import { VECTOR_DIM } from './embedder.js';
import { bucketOfCodes } from './quantize.js';
export function appendAnchor(db, scope, model, version) {
    const row = db
        .prepare('SELECT version, dim, model, generation, points FROM vector_meta WHERE scope = ?')
        .get(scope);
    if (row === undefined)
        return undefined;
    if (num(row['version']) !== version || num(row['dim']) !== VECTOR_DIM)
        return undefined;
    if (typeof row['model'] !== 'string' || row['model'] !== model)
        return undefined;
    const generation = num(row['generation']);
    const points = num(row['points']);
    const actual = db
        .prepare('SELECT count(*) AS c FROM vectors WHERE scope = ? AND generation = ?')
        .get(scope, generation);
    if (num(actual?.['c']) !== points)
        return undefined;
    return { generation, points };
}
function num(raw) {
    if (typeof raw === 'number')
        return raw;
    if (typeof raw === 'bigint')
        return Number(raw);
    return 0;
}
export function appendRows(db, scope, generation, startIdx, batch) {
    const count = batch.keys.length;
    const expected = count * VECTOR_DIM;
    if (batch.codes.length !== expected || batch.scales.length !== count) {
        throw new Error(`追加向量长度不符：码 ${batch.codes.length}/${expected}，尺度 ${batch.scales.length}/${count}`);
    }
    const labels = new Set();
    const insert = db.prepare(`INSERT OR REPLACE INTO vectors (scope, generation, idx, vkey, hash, vec, label, codes, scale)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    const empty = Buffer.alloc(0);
    for (let at = 0; at < count; at += 1) {
        const label = bucketOfCodes(batch.codes, at * VECTOR_DIM);
        labels.add(label);
        const codes = new Uint8Array(batch.codes.buffer, batch.codes.byteOffset + at * VECTOR_DIM, VECTOR_DIM);
        insert.run(scope, generation, startIdx + at, batch.keys[at] ?? '', batch.hashes[at] ?? '', empty, label, codes, batch.scales[at] ?? 1);
    }
    return labels;
}
