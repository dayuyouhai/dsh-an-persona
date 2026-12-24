import { localDateKey } from '../core/time.js';
import { hamming64, simhash64 } from './simhash.js';
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
export const CLUSTER_DISTANCE = 20;
export const USED_COOLDOWN_MS = 12 * 60 * 60 * 1000;
export const RIPE_HITS_THOUGHT = 3;
export const RIPE_MIN_HOURS_THOUGHT = 2;
export const RIPE_HITS_STANCE = 5;
export const RIPE_DISTINCT_DAYS = 3;
export const RIPE_MIN_DAYS_STANCE = 3;
export function clusterHeadOf(entry) {
    return entry.clusterId ?? entry.id;
}
export function usedRecently(entry, now) {
    const at = entry.usedAt === undefined ? Number.NaN : Date.parse(entry.usedAt);
    return !Number.isNaN(at) && now - at < USED_COOLDOWN_MS;
}
const COUNTER_MIN_CHARS = 10;
export function validCounter(value) {
    if (value === undefined)
        return undefined;
    const text = value.replace(/\s+/gu, ' ').trim().slice(0, 160);
    if (text.length < COUNTER_MIN_CHARS)
        return undefined;
    if (/^(暂无|无|没有|没找到)/u.test(text))
        return undefined;
    return text;
}
function daysOf(entry) {
    const out = new Set();
    for (const day of entry.hitDays ?? [])
        if (day !== '')
            out.add(day);
    const first = Date.parse(entry.firstAt);
    if (!Number.isNaN(first))
        out.add(localDateKey(first));
    const last = Date.parse(entry.lastAt);
    if (!Number.isNaN(last))
        out.add(localDateKey(last));
    return [...out];
}
export function independentTally(sorted) {
    const fresh = sorted.filter((entry) => entry.derivedFrom === undefined);
    const freshKeys = new Set();
    for (const entry of fresh)
        if (entry.evidenceKey !== undefined)
            freshKeys.add(entry.evidenceKey);
    const extraKeys = new Set();
    for (const entry of sorted) {
        if (entry.derivedFrom === undefined || entry.evidenceKey === undefined)
            continue;
        if (freshKeys.has(entry.evidenceKey))
            continue;
        extraKeys.add(entry.evidenceKey);
    }
    const days = new Set();
    for (const entry of fresh)
        for (const day of daysOf(entry))
            days.add(day);
    for (const entry of sorted) {
        if (entry.derivedFrom === undefined || entry.evidenceKey === undefined || !extraKeys.has(entry.evidenceKey))
            continue;
        for (const day of daysOf(entry))
            days.add(day);
    }
    const keys = new Set();
    for (const entry of sorted)
        if (entry.evidenceKey !== undefined)
            keys.add(entry.evidenceKey);
    let counter;
    for (const entry of sorted) {
        const valid = validCounter(entry.counter);
        if (valid !== undefined)
            counter = valid;
    }
    return {
        hits: fresh.reduce((sum, entry) => sum + entry.hits, 0) + extraKeys.size,
        days: days.size,
        keys: keys.size,
        ...(counter === undefined ? {} : { counter }),
    };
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
    const tally = independentTally(sorted);
    return {
        headId,
        entries: sorted,
        kinds,
        independentHits: tally.hits,
        independentDays: tally.days,
        evidenceKeys: tally.keys,
        ...(tally.counter === undefined ? {} : { counter: tally.counter }),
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
        return cluster.independentHits >= RIPE_HITS_STANCE
            && cluster.independentDays >= RIPE_DISTINCT_DAYS
            && cluster.counter !== undefined
            && now - at >= RIPE_MIN_DAYS_STANCE * DAY_MS;
    }
    if (!cluster.kinds.includes('thought'))
        return false;
    const at = Date.parse(cluster.firstAt);
    if (Number.isNaN(at))
        return false;
    return cluster.independentHits >= RIPE_HITS_THOUGHT
        && (cluster.evidenceKeys >= 1 || cluster.independentDays >= 2)
        && now - at >= RIPE_MIN_HOURS_THOUGHT * HOUR_MS;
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
