export const CONTEXT_DEFAULTS = { historyLimit: 10, summaryTurns: 30 };
export const CONTEXT_LIMITS = {
    historyLimit: { min: 0, max: 40 },
    summaryTurns: { min: 10, max: 60 },
};
function asRecord(value) {
    if (typeof value !== 'object' || value === null)
        return {};
    return value;
}
function pickClamped(value, fallback, min, max) {
    if (typeof value !== 'number' || !Number.isFinite(value))
        return fallback;
    return Math.round(Math.min(max, Math.max(min, value)));
}
export function resolveContextWindow(raw) {
    const record = asRecord(raw);
    return {
        historyLimit: pickClamped(record['historyLimit'], CONTEXT_DEFAULTS.historyLimit, CONTEXT_LIMITS.historyLimit.min, CONTEXT_LIMITS.historyLimit.max),
        summaryTurns: pickClamped(record['summaryTurns'], CONTEXT_DEFAULTS.summaryTurns, CONTEXT_LIMITS.summaryTurns.min, CONTEXT_LIMITS.summaryTurns.max),
    };
}
export function applyContextPatch(current, patch) {
    const record = asRecord(patch);
    let window = current;
    const history = record['historyLimit'];
    if (typeof history === 'number' && Number.isFinite(history)) {
        const next = pickClamped(history, current.historyLimit, CONTEXT_LIMITS.historyLimit.min, CONTEXT_LIMITS.historyLimit.max);
        if (next !== window.historyLimit)
            window = { ...window, historyLimit: next };
    }
    const summary = record['summaryTurns'];
    if (typeof summary === 'number' && Number.isFinite(summary)) {
        const next = pickClamped(summary, current.summaryTurns, CONTEXT_LIMITS.summaryTurns.min, CONTEXT_LIMITS.summaryTurns.max);
        if (next !== window.summaryTurns)
            window = { ...window, summaryTurns: next };
    }
    return window === current ? { changed: false, window: current } : { changed: true, window };
}
export function saveContextWindow(options) {
    const next = applyContextPatch(options.current, options.patch);
    if (!next.changed)
        return { ok: false, error: 'no-valid-field' };
    const written = options.settings.save('context', next.window);
    return written.ok ? { ok: true, window: next.window } : { ok: false, error: written.error };
}
