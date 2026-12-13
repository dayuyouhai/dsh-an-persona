const DECISIONS = new Set(['advance', 'verify', 'connect', 'defer', 'complete', 'settle']);
function record(value) {
    return typeof value === 'object' && value !== null ? value : {};
}
function text(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const flat = value.replace(/\s+/gu, ' ').trim();
    if (flat === '')
        return undefined;
    return flat.length <= max ? flat : flat.slice(0, max);
}
export function parseTriageIntent(value, nowMs) {
    const root = record(value);
    const decision = text(root['decision'], 16);
    if (decision === undefined || !DECISIONS.has(decision))
        return undefined;
    const next = text(root['next'], 160);
    const note = text(root['note'], 240);
    const query = text(root['query'], 160);
    const targetRef = text(root['targetRef'], 160);
    const waitFor = text(root['waitFor'], 120);
    const rawAt = text(root['nextAt'], 64);
    const at = rawAt === undefined ? Number.NaN : Date.parse(rawAt);
    const now = nowMs ?? Date.now();
    const nextAt = Number.isFinite(at) && at > now ? new Date(at).toISOString() : undefined;
    return {
        decision,
        ...(next === undefined ? {} : { next }),
        ...(note === undefined ? {} : { note }),
        ...(query === undefined ? {} : { query }),
        ...(targetRef === undefined ? {} : { targetRef }),
        ...(waitFor === undefined ? {} : { waitFor }),
        ...(nextAt === undefined ? {} : { nextAt }),
    };
}
