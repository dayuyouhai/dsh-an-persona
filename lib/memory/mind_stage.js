import { hamming64, simhash64 } from './simhash.js';
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
export const CLUSTER_DISTANCE = 20;
export const USED_COOLDOWN_MS = 12 * 60 * 60 * 1000;
export const RIPE_HITS_THOUGHT = 3;
export const RIPE_HOURS_THOUGHT = 24;
export const RIPE_HITS_STANCE = 5;
export const RIPE_DAYS_STANCE = 7;
export function clusterHeadOf(entry) {
    return entry.clusterId ?? entry.id;
}
export function usedRecently(entry, now) {
    const at = entry.usedAt === undefined ? Number.NaN : Date.parse(entry.usedAt);
    return !Number.isNaN(at) && now - at < USED_COOLDOWN_MS;
}
function liveOf(entries) {
    return entries.filter((entry) => entry.supersededBy === undefined && entry.settledAt === undefined);
}
function byFirstAt(left, right) {
    return left.firstAt.localeCompare(right.firstAt) || left.id.localeCompare(right.id);
}
function clusterOfGroup(head, members) {
    const sorted = [...members].sort(byFirstAt);
    const headLive = sorted.some((entry) => entry.id === head);
    const headId = headLive ? head : (sorted[0]?.id ?? head);
    const kinds = [];
    for (const entry of sorted)
        if (!kinds.includes(entry.kind))
            kinds.push(entry.kind);
    const independent = sorted.filter((entry) => entry.derivedFrom === undefined);
    const threads = sorted.filter((entry) => entry.kind === 'thread');
    const firstAt = (independent[0] ?? sorted[0])?.firstAt ?? '';
    return {
        headId,
        entries: sorted,
        kinds,
        independentHits: independent.reduce((sum, entry) => sum + entry.hits, 0),
        hits: sorted.reduce((sum, entry) => sum + entry.hits, 0),
        firstAt,
        ...(threads.length === 0 ? {} : { threadFirstAt: threads[0].firstAt }),
    };
}
export function liveClusters(entries) {
    const groups = new Map();
    for (const entry of liveOf(entries)) {
        const key = clusterHeadOf(entry);
        const list = groups.get(key);
        if (list === undefined)
            groups.set(key, [entry]);
        else
            list.push(entry);
    }
    return [...groups.entries()]
        .map(([head, members]) => clusterOfGroup(head, members))
        .sort((left, right) => left.firstAt.localeCompare(right.firstAt) || left.headId.localeCompare(right.headId));
}
export function actingHeadOf(entries, entry) {
    if (entry.supersededBy !== undefined || entry.settledAt !== undefined)
        return null;
    const cluster = liveClusters(entries).find((item) => item.entries.some((member) => member.id === entry.id));
    return cluster === undefined ? null : cluster.headId;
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
            best = { entry, distance };
    }
    if (best === undefined)
        return undefined;
    return actingHeadOf(entries, best.entry) ?? clusterHeadOf(best.entry);
}
export function isRipeCluster(cluster, now) {
    if (cluster.entries.length === 0)
        return false;
    if (cluster.kinds.some((kind) => kind !== 'thought' && kind !== 'thread'))
        return false;
    if (cluster.threadFirstAt !== undefined) {
        const at = Date.parse(cluster.threadFirstAt);
        if (Number.isNaN(at))
            return false;
        return cluster.independentHits >= RIPE_HITS_STANCE && now - at >= RIPE_DAYS_STANCE * DAY_MS;
    }
    if (!cluster.kinds.includes('thought'))
        return false;
    const at = Date.parse(cluster.firstAt);
    if (Number.isNaN(at))
        return false;
    return cluster.independentHits >= RIPE_HITS_THOUGHT && now - at >= RIPE_HOURS_THOUGHT * HOUR_MS;
}
export function ripeClusters(entries, now) {
    return liveClusters(entries).filter((cluster) => isRipeCluster(cluster, now));
}
export function normalizeCluster(entries, headId) {
    const cluster = liveClusters(entries).find((item) => item.headId === headId);
    if (cluster === undefined)
        return entries;
    const members = new Set(cluster.entries.map((entry) => entry.id));
    let changed = false;
    const next = entries.map((entry) => {
        if (!members.has(entry.id) || entry.supersededBy !== undefined || entry.settledAt !== undefined)
            return entry;
        if (entry.id === headId) {
            if (entry.clusterId === undefined)
                return entry;
            changed = true;
            const { clusterId: _dropped, ...rest } = entry;
            return rest;
        }
        if (entry.clusterId === headId)
            return entry;
        changed = true;
        return { ...entry, clusterId: headId };
    });
    return changed ? next : entries;
}
