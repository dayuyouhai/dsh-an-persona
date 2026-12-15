import { LOOKUP_SCOPE_NAMES } from '../memory/lookup_kernel.js';
import { MAX_LOOKUP_QUERIES } from '../memory/lookup_plan.js';
function asString(value, maxChars) {
    if (typeof value !== 'string')
        return undefined;
    const trimmed = value.trim();
    if (trimmed === '')
        return undefined;
    return trimmed.length > maxChars ? trimmed.slice(0, maxChars) : trimmed;
}
function scopeOf(value) {
    return typeof value === 'string' && LOOKUP_SCOPE_NAMES.includes(value)
        ? value
        : undefined;
}
function queryOf(value, maxQueryChars) {
    if (typeof value === 'string') {
        const query = asString(value, maxQueryChars);
        return query === undefined ? undefined : { query };
    }
    if (typeof value !== 'object' || value === null)
        return undefined;
    const record = value;
    const query = asString(record['query'], maxQueryChars);
    const scope = scopeOf(record['scope']);
    if (query === undefined)
        return undefined;
    return { query, ...(scope === undefined ? {} : { scope }) };
}
export function parseLookupIntent(root, maxQueryChars) {
    const lookup = {};
    const idsRaw = root['ids'];
    const ids = (Array.isArray(idsRaw) ? idsRaw : [idsRaw])
        .map((item) => asString(item, 16))
        .filter((item) => item !== undefined);
    if (ids.length > 0)
        lookup.ids = ids.slice(0, 20);
    const queriesRaw = root['queries'];
    const queries = [];
    const seen = new Set();
    if (ids.length === 0) {
        for (const item of Array.isArray(queriesRaw) ? queriesRaw : [queriesRaw]) {
            const spec = queryOf(item, maxQueryChars);
            if (spec === undefined)
                continue;
            const key = `${spec.scope ?? 'all'}|${spec.query}`;
            if (seen.has(key))
                continue;
            seen.add(key);
            queries.push(spec);
            if (queries.length >= MAX_LOOKUP_QUERIES)
                break;
        }
    }
    if (queries.length > 0)
        lookup.queries = queries;
    const since = asString(root['since'], 40);
    const until = asString(root['until'], 40);
    if (since !== undefined)
        lookup.since = since;
    if (until !== undefined)
        lookup.until = until;
    if (root['order'] === 'oldest' || root['order'] === 'recent')
        lookup.order = root['order'];
    return lookup;
}
