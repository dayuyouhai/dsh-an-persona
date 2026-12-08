import { fuseRanked } from './fusion.js';
export const DEFAULT_VECTOR_QUOTA = 2;
export function vectorSlotsFor(limit, quota) {
    if (!Number.isFinite(quota) || quota <= 0)
        return 0;
    return Math.min(Math.floor(quota), Math.max(0, Math.max(1, limit) - 1));
}
export function pickWithQuota(input) {
    const limit = Math.max(1, input.limit);
    const vectorSlots = vectorSlotsFor(limit, input.quota);
    if (vectorSlots === 0) {
        const rows = input.literal.slice(0, limit);
        return { rows, literalSelected: rows.length, vectorSelected: 0, vectorSlots: 0 };
    }
    const literalSlots = Math.max(1, limit - vectorSlots);
    const literal = input.literal.slice(0, literalSlots);
    const seen = new Set(literal.map(input.keyOf));
    const vector = [];
    for (const row of input.vector) {
        const key = input.keyOf(row);
        if (key === '' || seen.has(key))
            continue;
        seen.add(key);
        vector.push(row);
        if (vector.length >= limit - literal.length)
            break;
    }
    const fused = fuseRanked([
        { name: 'fts', items: literal.filter(input.strong), weight: 3 },
        { name: 'fts-weak', items: literal.filter((row) => !input.strong(row)), weight: 1 },
        { name: 'vector', items: vector, weight: 2 },
    ], input.keyOf, limit);
    const rows = fused.map((hit) => hit.item);
    const literalKeys = new Set(literal.map(input.keyOf));
    return {
        rows,
        literalSelected: literal.length,
        vectorSelected: rows.filter((row) => !literalKeys.has(input.keyOf(row))).length,
        vectorSlots,
    };
}
