import { clusterOf, promotions, usedRecently } from './mind_stage.js';
export const MIND_LIMITS = {
    thought: 60,
    thread: 8,
    stance: 5,
    imagine: 6,
};
export const MIND_FLOOR = 0.5;
const SPOKEN_SUPPRESS_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
function mindId(kind, text) {
    let hash = 0;
    for (const char of text)
        hash = (hash * 31 + (char.codePointAt(0) ?? 0)) | 0;
    return `${kind}-${Math.abs(hash).toString(36)}`;
}
function clampWeight(value) {
    if (typeof value !== 'number' || !Number.isFinite(value))
        return 3;
    return Math.max(1, Math.min(5, Math.round(value)));
}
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
export function isLiveMind(entry) {
    return entry.supersededBy === undefined && entry.settledAt === undefined;
}
export function activeMind(entries, now = Date.now()) {
    return entries
        .filter((entry) => isLiveMind(entry))
        .sort((left, right) => mindSalience(right, now) - mindSalience(left, now) || right.hits - left.hits);
}
export function briefMind(entries, now = Date.now()) {
    const active = activeMind(entries, now);
    const thread = active.find((entry) => entry.kind === 'thread' &&
        entry.mentionCount < 1 &&
        !usedRecently(entry, now) &&
        mindSalience(entry, now) >= MIND_FLOOR);
    if (thread !== undefined)
        return thread;
    return active.find((entry) => entry.kind === 'stance' &&
        entry.mentionCount < 1 &&
        !usedRecently(entry, now) &&
        mindSalience(entry, now) >= MIND_FLOOR);
}
export function recentThought(entries, now = Date.now(), windowMs = 2 * 60 * 60 * 1000) {
    return [...entries]
        .filter((entry) => entry.kind === 'thought' && isLiveMind(entry))
        .filter((entry) => entry.mentionCount < 1)
        .filter((entry) => !usedRecently(entry, now))
        .filter((entry) => {
        const at = Date.parse(entry.lastAt);
        return !Number.isNaN(at) && now - at <= windowMs;
    })
        .sort((left, right) => right.lastAt.localeCompare(left.lastAt))[0];
}
function capMind(entries, kind, now) {
    const same = entries.filter((entry) => entry.kind === kind && isLiveMind(entry));
    if (same.length <= MIND_LIMITS[kind])
        return entries;
    const at = Date.parse(now);
    const heat = (entry) => mindSalienceForEviction(entry, Number.isNaN(at) ? Date.now() : at);
    const doomed = [...same].sort((left, right) => heat(left) - heat(right))[0];
    return doomed === undefined ? entries : entries.filter((entry) => entry !== doomed);
}
export function mergeMind(entries, input, basedOn, now = new Date().toISOString(), sourceId) {
    const text = input.text.trim();
    const why = (input.why ?? '').trim();
    if (text === '')
        return entries;
    const kind = input.kind === 'thought' || input.kind === 'stance' || input.kind === 'imagine'
        ? input.kind
        : 'thread';
    if (kind !== 'thought' && why === '')
        return entries;
    const existing = entries.find((entry) => entry.kind === kind && entry.text === text);
    if (existing !== undefined) {
        return entries.map((entry) => entry === existing
            ? {
                ...entry,
                hits: entry.hits + 1,
                lastAt: now,
                weight: Math.max(entry.weight, clampWeight(input.weight)),
                supersededBy: undefined,
                settledAt: undefined,
                ...(input.seed === undefined ? {} : { seed: input.seed.slice(0, 80) }),
                ...(input.grounded === undefined ? {} : { grounded: input.grounded }),
            }
            : entry);
    }
    const source = sourceId === undefined ? undefined : entries.find((entry) => entry.id === sourceId);
    const clusterId = source !== undefined
        ? source.clusterId ?? source.id
        : clusterOf(entries, text, kind);
    const next = {
        id: mindId(kind, text),
        kind,
        text: text.slice(0, 120),
        why: why.slice(0, 80),
        basedOn: [...new Set(basedOn)].slice(0, 8),
        weight: clampWeight(input.weight),
        hits: 1,
        firstAt: now,
        lastAt: now,
        mentionCount: 0,
        ...(input.seed === undefined ? {} : { seed: input.seed.slice(0, 80) }),
        ...(input.grounded === undefined ? {} : { grounded: input.grounded }),
        ...(clusterId === undefined ? {} : { clusterId }),
        ...(sourceId === undefined ? {} : { derivedFrom: sourceId }),
    };
    const target = (input.replaces ?? '').trim();
    const merged = target === ''
        ? [...entries]
        : entries.map((entry) => entry.text === target ? { ...entry, supersededBy: next.id } : entry);
    merged.push(next);
    return capMind(merged, kind, now);
}
export function promoteMind(entries, text, now = new Date().toISOString()) {
    const target = entries.find((entry) => entry.text === text.trim() &&
        isLiveMind(entry) &&
        (entry.kind === 'thought' || entry.kind === 'thread'));
    if (target === undefined)
        return entries;
    const to = target.kind === 'thought' ? 'thread' : 'stance';
    const next = entries.map((entry) => entry === target ? { ...entry, kind: to, lastAt: now } : entry);
    return capMind(next, to, now);
}
export function settleMind(entries, texts, now = new Date().toISOString()) {
    const targets = new Set(texts.map((text) => text.trim()).filter((text) => text !== ''));
    if (targets.size === 0)
        return entries;
    let hit = false;
    const next = entries.map((entry) => {
        if (!targets.has(entry.text) || entry.settledAt !== undefined)
            return entry;
        hit = true;
        return { ...entry, settledAt: now };
    });
    return hit ? next : entries;
}
export function markSpoken(entries, messages, now = new Date().toISOString()) {
    const texts = messages.map((message) => message.trim()).filter((message) => message !== '');
    if (texts.length === 0)
        return entries;
    let changed = false;
    const next = entries.map((entry) => {
        if (!isLiveMind(entry))
            return entry;
        const spoken = texts.some((message) => message.includes(entry.text) || (entry.text.length >= 6 && message.includes(entry.text.slice(0, 6))));
        if (!spoken)
            return entry;
        changed = true;
        return { ...entry, spokenAt: now, mentionCount: entry.mentionCount + 1 };
    });
    return changed ? next : entries;
}
export function markSpokenById(entries, id, now = new Date().toISOString()) {
    if (id === '')
        return entries;
    let changed = false;
    const next = entries.map((entry) => {
        if (entry.id !== id || !isLiveMind(entry))
            return entry;
        changed = true;
        return { ...entry, spokenAt: now, mentionCount: entry.mentionCount + 1 };
    });
    return changed ? next : entries;
}
export function markLooked(entries, ids, now = new Date().toISOString()) {
    const targets = new Set(ids.filter((id) => id !== ''));
    if (targets.size === 0)
        return entries;
    let changed = false;
    const next = entries.map((entry) => {
        if (!targets.has(entry.id) || !isLiveMind(entry))
            return entry;
        changed = true;
        return { ...entry, lookedAt: now };
    });
    return changed ? next : entries;
}
export function markUsed(entries, id, now = new Date().toISOString()) {
    if (id === '')
        return entries;
    let changed = false;
    const next = entries.map((entry) => {
        if (entry.id !== id || !isLiveMind(entry))
            return entry;
        changed = true;
        return { ...entry, usedAt: now };
    });
    return changed ? next : entries;
}
export function advanceMind(entries, now = Date.now()) {
    const plan = promotions(entries, now);
    if (plan.length === 0)
        return entries;
    const at = new Date(now).toISOString();
    let next = entries;
    for (const step of plan) {
        next = next.map((entry) => (entry.id === step.id ? { ...entry, kind: step.to, lastAt: at } : entry));
        next = capMind(next, step.to, at);
    }
    return next;
}
export function pruneMind(entries, now = Date.now()) {
    const iso = new Date(now).toISOString();
    let out = entries;
    for (const kind of ['thought', 'thread', 'stance', 'imagine']) {
        out = capMind(out, kind, iso);
    }
    return out;
}
