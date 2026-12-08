import { DEBUG_KIND_LABELS, DEBUG_KINDS } from '../../memory/debug_log.js';
const TRACE_TRIGGERS = new Set(['message', 'heartbeat', 'command', 'timer', 'followup', 'learn']);
function triggerOf(entry) {
    if (entry.trigger !== undefined && TRACE_TRIGGERS.has(entry.trigger))
        return entry.trigger;
    if (entry.kind === 'learn')
        return 'learn';
    if (entry.kind === 'api' || entry.kind === 'action' || entry.kind === 'subplugin' || entry.kind === 'event' || entry.kind === 'lifecycle') {
        return entry.kind;
    }
    return entry.kind === 'turn' ? 'message' : 'timer';
}
function toTraceRecord(entry) {
    const llm = entry.system !== undefined || entry.sent !== undefined || entry.raw !== undefined
        ? {
            ms: entry.ms ?? 0,
            attempts: 1,
            ...(entry.ok === false ? { outcome: 'skipped', ...(entry.reason === undefined ? {} : { note: entry.reason }) } : { outcome: 'ok' }),
            ...(entry.system === undefined ? {} : { system: entry.system }),
            ...(entry.sent === undefined ? {} : { user: entry.sent }),
            ...(entry.raw === undefined ? {} : { raw: entry.raw }),
            ...(entry.reasoning !== undefined
                ? { reasoning: entry.reasoning }
                : entry.reasoningChars === undefined ? {} : { reasoningChars: entry.reasoningChars }),
            ...(entry.history === undefined ? {} : { history: entry.history }),
        }
        : undefined;
    const behavior = entry.kind === 'api' || entry.kind === 'action' || entry.kind === 'subplugin' || entry.kind === 'event' || entry.kind === 'lifecycle'
        ? {
            name: entry.name ?? entry.kind,
            ...(entry.ok === undefined ? {} : { ok: entry.ok }),
            ...(entry.status === undefined ? {} : { status: entry.status }),
            ...(entry.detail === undefined ? {} : { detail: entry.detail }),
            ...(entry.ms === undefined ? {} : { ms: entry.ms }),
            ...(entry.plugin === undefined ? {} : { plugin: entry.plugin }),
        }
        : undefined;
    return {
        id: entry.traceId ?? (entry.name === undefined ? `log-${entry.at}-${entry.kind}` : `log-${entry.at}-${entry.kind}-${entry.name}`),
        ts: entry.at,
        trigger: triggerOf(entry),
        kind: entry.kind,
        kindLabel: DEBUG_KIND_LABELS[entry.kind],
        ...(entry.input === undefined ? {} : { input: entry.input }),
        ...(llm === undefined ? {} : { llm }),
        ...(behavior === undefined ? {} : { behavior }),
        ...(entry.recalled === undefined ? {} : { recall: { relevant: entry.recalled, recent: 0 } }), ...(entry.recallTrace === undefined ? {} : { recallTrace: entry.recallTrace }),
    };
}
export const TRACE_KIND_OPTIONS = [
    { kind: 'all', label: '全部' },
    ...DEBUG_KINDS.map((kind) => ({ kind, label: DEBUG_KIND_LABELS[kind] })),
];
export function kindOfUrl(raw) {
    return DEBUG_KINDS.find((kind) => kind === raw);
}
function kindOfTrace(record) {
    if (record.kind !== undefined && DEBUG_KINDS.includes(record.kind))
        return record.kind;
    if (record.trigger === 'learn')
        return 'learn';
    if (record.trigger === 'message' || record.trigger === 'followup' || record.trigger === 'command')
        return 'turn';
    if (record.trigger === 'timer')
        return 'wake';
    return undefined;
}
export function recentTrace(deps, limit, kind) {
    const stats = deps.tracer.stats();
    const head = { stats, kind: kind ?? 'all', kinds: TRACE_KIND_OPTIONS };
    if (deps.debug.enabled()) {
        try {
            const entries = deps.debug.recent(limit, kind)
                .filter((entry) => kind === undefined || entry.kind === kind)
                .slice(-limit);
            if (entries.length > 0 || kind !== undefined) {
                const records = entries.reverse().map(toTraceRecord);
                return { ...head, source: 'log', records };
            }
        }
        catch {
        }
    }
    const snapshot = deps.tracer.snapshot(limit);
    const records = kind === undefined ? snapshot : snapshot.filter((record) => kindOfTrace(record) === kind);
    return { ...head, source: 'ring', records };
}
