import { numField, textField } from './segments.js';
export function readVectorMeta(db, scope, version, dim) {
    const meta = db
        .prepare('SELECT version, dim, model, built_at, generation, points FROM vector_meta WHERE scope = ?')
        .get(scope);
    if (meta === undefined)
        return undefined;
    if (numField(meta['version']) !== version || numField(meta['dim']) !== dim)
        return undefined;
    const counted = db
        .prepare('SELECT count(*) AS c FROM vectors WHERE scope = ? AND generation = ?')
        .get(scope, numField(meta['generation']));
    return {
        model: textField(meta['model']),
        points: numField(meta['points']),
        rows: numField(counted?.['c']),
        builtAt: textField(meta['built_at']),
    };
}
