export const REVIEW_THRESHOLD = {
    records: 100_000,
    bytes: 512 * 1024 * 1024,
};
function ratioOf(value, threshold) {
    if (!Number.isFinite(threshold) || threshold <= 0)
        return 0;
    return value / threshold;
}
export function coldSnapshot(db, vectorRows, now = new Date(), thresholds = REVIEW_THRESHOLD) {
    if (db === undefined)
        return undefined;
    const stats = db.stats();
    const kinds = db.kinds();
    let oldestAt = '';
    let newestAt = '';
    for (const row of kinds) {
        if (row.firstAt !== '' && (oldestAt === '' || row.firstAt < oldestAt))
            oldestAt = row.firstAt;
        if (row.lastAt !== '' && (newestAt === '' || row.lastAt > newestAt))
            newestAt = row.lastAt;
    }
    const from = Date.parse(oldestAt);
    const to = Date.parse(newestAt);
    const spanMs = Number.isFinite(from) && Number.isFinite(to) ? to - from : 0;
    const recordsRatio = ratioOf(stats.records, thresholds.records);
    const bytesRatio = ratioOf(stats.bytes, thresholds.bytes);
    void now;
    return {
        records: stats.records,
        indexed: stats.indexed,
        bytes: stats.bytes,
        vectorRows,
        kinds,
        oldestAt,
        newestAt,
        spanDays: spanMs > 0 ? Math.floor(spanMs / 86_400_000) : 0,
        recordsRatio,
        bytesRatio,
        reviewDue: recordsRatio >= 1 || bytesRatio >= 1,
    };
}
export function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0)
        return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
        value /= 1024;
        unit += 1;
    }
    return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}
