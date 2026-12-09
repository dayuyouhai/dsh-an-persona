const FALLBACK_DIM = 512;
const DDL = `CREATE TABLE IF NOT EXISTS vector_generation_meta (
  scope TEXT NOT NULL,
  generation INTEGER NOT NULL,
  model TEXT NOT NULL DEFAULT '',
  dim INTEGER NOT NULL DEFAULT 0,
  built_at TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (scope, generation)
)`;
const ENSURED = new WeakSet();
export function ensureGenerationMeta(db) {
    if (ENSURED.has(db))
        return;
    db.exec(DDL);
    ENSURED.add(db);
}
export function recordGeneration(db, input) {
    ensureGenerationMeta(db);
    db.prepare(`INSERT INTO vector_generation_meta (scope, generation, model, dim, built_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(scope, generation) DO UPDATE SET
       model = excluded.model, dim = excluded.dim, built_at = excluded.built_at`).run(input.scope, input.generation, input.model, input.dim, input.builtAt);
}
function activeGenerations(db) {
    const out = new Map();
    const rows = db.prepare('SELECT scope, generation FROM vector_meta').all();
    for (const row of rows) {
        const scope = typeof row['scope'] === 'string' ? row['scope'] : '';
        const generation = typeof row['generation'] === 'number' ? row['generation'] : Number(row['generation'] ?? 0);
        if (scope !== '' && Number.isFinite(generation))
            out.set(scope, generation);
    }
    return out;
}
function pointsOf(db, scope, generation) {
    const table = scope === 'chunk' ? 'vector_chunk_rows' : 'vectors';
    const row = db
        .prepare(`SELECT count(*) AS c FROM ${table} WHERE scope = ? AND generation = ?`)
        .get(scope, generation);
    const count = typeof row?.['c'] === 'number' ? row['c'] : Number(row?.['c'] ?? 0);
    return Number.isFinite(count) ? count : 0;
}
function bytesOf(scope, dim, points) {
    return points * (Math.max(dim, FALLBACK_DIM) + 40);
}
export function retiredIndexes(db) {
    ensureGenerationMeta(db);
    const active = activeGenerations(db);
    const rows = db
        .prepare('SELECT scope, generation, model, dim, built_at FROM vector_generation_meta ORDER BY scope, generation')
        .all();
    const out = [];
    for (const row of rows) {
        const scope = typeof row['scope'] === 'string' ? row['scope'] : '';
        const generation = typeof row['generation'] === 'number' ? row['generation'] : Number(row['generation'] ?? 0);
        if (scope === '' || !Number.isFinite(generation))
            continue;
        if (active.get(scope) === generation)
            continue;
        const points = pointsOf(db, scope, generation);
        if (points === 0)
            continue;
        const dim = typeof row['dim'] === 'number' ? row['dim'] : Number(row['dim'] ?? FALLBACK_DIM);
        out.push({
            scope,
            generation,
            model: typeof row['model'] === 'string' ? row['model'] : '',
            dim: Number.isFinite(dim) && dim > 0 ? dim : FALLBACK_DIM,
            points,
            bytes: bytesOf(scope, dim, points),
            ...(typeof row['built_at'] === 'string' && row['built_at'] !== '' ? { builtAt: row['built_at'] } : {}),
        });
    }
    return out;
}
export function pruneGenerations(db, scope, activeGeneration) {
    ensureGenerationMeta(db);
    const keepFrom = Math.max(0, activeGeneration - 1);
    db.prepare('DELETE FROM vector_generation_meta WHERE scope = ? AND generation < ?').run(scope, keepFrom);
    db.prepare('DELETE FROM vectors WHERE scope = ? AND generation < ?').run(scope, keepFrom);
    db.prepare('DELETE FROM vector_segments WHERE scope = ? AND generation < ?').run(scope, keepFrom);
    db.prepare('DELETE FROM vector_chunk_rows WHERE scope = ? AND generation < ?').run(scope, keepFrom);
}
export function deleteRetiredIndexes(db) {
    ensureGenerationMeta(db);
    const active = activeGenerations(db);
    const rows = db
        .prepare('SELECT scope, generation, dim FROM vector_generation_meta')
        .all();
    let generations = 0;
    let bytes = 0;
    for (const row of rows) {
        const scope = typeof row['scope'] === 'string' ? row['scope'] : '';
        const generation = typeof row['generation'] === 'number' ? row['generation'] : Number(row['generation'] ?? 0);
        if (scope === '' || !Number.isFinite(generation))
            continue;
        if (active.get(scope) === generation)
            continue;
        const points = pointsOf(db, scope, generation);
        if (points === 0) {
            db.prepare('DELETE FROM vector_generation_meta WHERE scope = ? AND generation = ?').run(scope, generation);
            continue;
        }
        const dim = typeof row['dim'] === 'number' ? row['dim'] : Number(row['dim'] ?? FALLBACK_DIM);
        bytes += bytesOf(scope, dim, points);
        generations += 1;
        db.prepare('DELETE FROM vector_generation_meta WHERE scope = ? AND generation = ?').run(scope, generation);
        if (scope === 'chunk') {
            db.prepare('DELETE FROM vector_chunk_rows WHERE scope = ? AND generation = ?').run(scope, generation);
        }
        else {
            db.prepare('DELETE FROM vector_segments WHERE scope = ? AND generation = ?').run(scope, generation);
            db.prepare('DELETE FROM vectors WHERE scope = ? AND generation = ?').run(scope, generation);
        }
    }
    return { generations, bytes };
}
export function clearGenerationMeta(db, scope) {
    ensureGenerationMeta(db);
    db.prepare('DELETE FROM vector_generation_meta WHERE scope = ?').run(scope);
}
