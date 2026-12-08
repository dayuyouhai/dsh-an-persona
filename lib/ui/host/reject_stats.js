import { localDateKey } from '../../core/time.js';
import { LEDGER_KEYS } from '../../memory/db/ledger.js';
const MAX_DAYS = 120;
function emptyStats() {
    return { total: 0, days: {}, sources: {}, purposes: {} };
}
function normalize(raw) {
    if (typeof raw !== 'object' || raw === null)
        return emptyStats();
    const record = raw;
    const daysRaw = typeof record['days'] === 'object' && record['days'] !== null
        ? record['days']
        : {};
    const sourcesRaw = typeof record['sources'] === 'object' && record['sources'] !== null
        ? record['sources']
        : {};
    const purposesRaw = typeof record['purposes'] === 'object' && record['purposes'] !== null
        ? record['purposes']
        : {};
    const days = {};
    for (const [key, value] of Object.entries(daysRaw)) {
        if (typeof value === 'number' && Number.isFinite(value) && value > 0)
            days[key] = Math.floor(value);
    }
    const sources = {};
    for (const [key, value] of Object.entries(sourcesRaw)) {
        if (typeof value === 'number' && Number.isFinite(value) && value > 0)
            sources[key] = Math.floor(value);
    }
    const purposes = {};
    for (const [key, value] of Object.entries(purposesRaw)) {
        if (typeof value === 'number' && Number.isFinite(value) && value > 0)
            purposes[key] = Math.floor(value);
    }
    return {
        total: typeof record['total'] === 'number' && Number.isFinite(record['total']) ? Math.max(0, Math.floor(record['total'])) : 0,
        days,
        sources,
        purposes,
        ...(typeof record['lastAt'] === 'string' ? { lastAt: record['lastAt'] } : {}),
        ...(typeof record['lastSource'] === 'string' ? { lastSource: record['lastSource'] } : {}),
        ...(typeof record['lastPurpose'] === 'string' ? { lastPurpose: record['lastPurpose'] } : {}),
    };
}
export function createRejectStatsStore(options) {
    return {
        record(source, at = new Date().toISOString(), purpose = 'chat') {
            const key = localDateKey(at);
            const kind = purpose.trim() === '' ? 'chat' : purpose.trim();
            options.ledger.update(LEDGER_KEYS.reject, (current) => {
                const stats = normalize(current);
                const days = { ...stats.days };
                const cutoff = localDateKey(Date.now() - MAX_DAYS * 24 * 60 * 60 * 1000);
                for (const day of Object.keys(days)) {
                    if (day !== '' && day < cutoff)
                        delete days[day];
                }
                if (key !== '')
                    days[key] = (days[key] ?? 0) + 1;
                return {
                    total: stats.total + 1,
                    days,
                    sources: { ...stats.sources, [source]: (stats.sources[source] ?? 0) + 1 },
                    purposes: { ...stats.purposes, [kind]: (stats.purposes[kind] ?? 0) + 1 },
                    lastAt: at,
                    lastSource: source,
                    lastPurpose: kind,
                };
            });
        },
        snapshot() {
            const stats = normalize(options.ledger.read(LEDGER_KEYS.reject));
            const today = stats.days[localDateKey()] ?? 0;
            const sources = Object.entries(stats.sources)
                .map(([source, count]) => ({ source, count }))
                .sort((left, right) => right.count - left.count || left.source.localeCompare(right.source));
            const purposes = Object.entries(stats.purposes)
                .map(([purpose, count]) => ({ purpose, count }))
                .sort((left, right) => right.count - left.count || left.purpose.localeCompare(right.purpose));
            return {
                total: stats.total,
                today,
                sources,
                purposes,
                ...(stats.lastAt === undefined ? {} : { lastAt: stats.lastAt }),
                ...(stats.lastSource === undefined ? {} : { lastSource: stats.lastSource }),
                ...(stats.lastPurpose === undefined ? {} : { lastPurpose: stats.lastPurpose }),
            };
        },
    };
}
