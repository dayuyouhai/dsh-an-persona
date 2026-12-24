function asString(value, maxChars) {
    if (typeof value !== 'string')
        return undefined;
    const trimmed = value.trim();
    if (trimmed === '')
        return undefined;
    return trimmed.length > maxChars ? trimmed.slice(0, maxChars) : trimmed;
}
export function parseSearchIntent(raw, maxQueryChars) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const query = asString(raw['query'], maxQueryChars);
    return query === undefined ? undefined : { query };
}
