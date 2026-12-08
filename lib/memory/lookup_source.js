export function queryKind(db, kind, query, options) {
    if (db === undefined)
        return undefined;
    const base = {
        limit: options.limit,
        ...(options.since === undefined ? {} : { since: options.since }),
        ...(options.until === undefined ? {} : { until: options.until }),
        ...(options.scope === undefined || options.scope === '' ? {} : { scope: options.scope }),
    };
    const trimmed = query.trim();
    if (trimmed === '')
        return db.list(kind, { ...base, oldest: options.oldest });
    return db.search(kind, trimmed, {
        ...base,
        order: options.oldest ? 'oldest' : 'recent',
    });
}
export function preferSql(rows, options) {
    if (rows === undefined)
        return false;
    if (options.query.trim() === '')
        return true;
    return rows.length >= options.limit;
}
