export const MIND_FLOOR = 0.5;
const SPOKEN_SUPPRESS_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
export function mindSalience(entry, now = Date.now()) {
    return mindSalienceInner(entry, now, true, true);
}
export function mindSalienceForEviction(entry, now = Date.now()) {
    return mindSalienceInner(entry, now, false, false);
}
function mindSalienceInner(entry, now, applySpoken, countLooked) {
    const base = Math.max(1, Math.min(5, entry.weight)) / 5;
    const lastAt = Date.parse(entry.lastAt);
    const lookedAt = entry.lookedAt === undefined ? Number.NaN : Date.parse(entry.lookedAt);
    const at = countLooked && !Number.isNaN(lookedAt) ? Math.max(lastAt, lookedAt) : lastAt;
    const ageDays = Number.isNaN(at) ? 0 : Math.max(0, (now - at) / DAY_MS);
    const halfLife = entry.kind === 'stance' ? 90 : entry.kind === 'imagine' ? 7 : 30;
    const freshness = Math.pow(0.5, ageDays / halfLife);
    const spokenAt = entry.spokenAt === undefined ? Number.NaN : Date.parse(entry.spokenAt);
    const spoken = !applySpoken || Number.isNaN(spokenAt)
        ? 1
        : now - spokenAt < SPOKEN_SUPPRESS_DAYS * DAY_MS ? 0.3 : 1;
    return Math.round(base * freshness * spoken * 100) / 100;
}
