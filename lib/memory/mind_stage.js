import { hamming64, simhash64 } from './simhash.js';
const DAY_MS = 24 * 60 * 60 * 1000;
export const CLUSTER_DISTANCE = 20;
export const USED_COOLDOWN_MS = 12 * 60 * 60 * 1000;
export function clusterHeadOf(entry) {
    return entry.clusterId ?? entry.id;
}
export function usedRecently(entry, now) {
    const at = entry.usedAt === undefined ? Number.NaN : Date.parse(entry.usedAt);
    return !Number.isNaN(at) && now - at < USED_COOLDOWN_MS;
}
export function clusterOf(entries, text, kind) {
    const trimmed = text.trim();
    if (trimmed === '')
        return undefined;
    const fingerprint = simhash64(trimmed);
    if (fingerprint === 0n)
        return undefined;
    let best;
    for (const entry of entries) {
        if (entry.kind !== kind || entry.supersededBy !== undefined || entry.settledAt !== undefined)
            continue;
        const distance = hamming64(fingerprint, simhash64(entry.text));
        if (distance > CLUSTER_DISTANCE)
            continue;
        if (best === undefined || distance < best.distance)
            best = { head: clusterHeadOf(entry), distance };
    }
    return best?.head;
}
export function promotions(entries, now) {
    const out = [];
    for (const entry of entries) {
        if (entry.supersededBy !== undefined || entry.settledAt !== undefined)
            continue;
        if (entry.clusterId !== undefined && entry.clusterId !== entry.id)
            continue;
        const group = entries.filter((item) => item.id === entry.id || item.clusterId === entry.id);
        const hits = group.reduce((sum, item) => sum + item.hits, 0);
        const firstAt = group.reduce((min, item) => (item.firstAt < min ? item.firstAt : min), entry.firstAt);
        const at = Date.parse(firstAt);
        const age = Number.isNaN(at) ? 0 : now - at;
        if (entry.kind === 'thought' && hits >= 3 && age >= DAY_MS) {
            out.push({ id: entry.id, to: 'thread' });
        }
        else if (entry.kind === 'thread' && hits >= 5 && age >= 7 * DAY_MS) {
            out.push({ id: entry.id, to: 'stance' });
        }
    }
    return out;
}
