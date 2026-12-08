import { clampSearchRounds, DEFAULT_SEARCH_ROUNDS, MAX_SEARCH_ROUNDS, MIN_SEARCH_ROUNDS, } from '../../core/search_rounds.js';
import { DEFAULT_EVIDENCE_MAX, DEFAULT_EVIDENCE_MIN, MAX_EVIDENCE_ITEMS, MIN_EVIDENCE_ITEMS, resolveEvidenceLimits, } from '../../core/evidence_limits.js';
export const MIN_VECTOR_QUOTA = 0;
export const MAX_VECTOR_QUOTA = 5;
export const DEFAULT_VECTOR_QUOTA_SETTING = 2;
export const OBJECT_ROUTER_MODES = ['off', 'shadow', 'on'];
export { MAX_SEARCH_ROUNDS, MIN_SEARCH_ROUNDS, MAX_EVIDENCE_ITEMS, MIN_EVIDENCE_ITEMS };
export const SEARCH_ROUNDS_DEFAULTS = {
    maxRounds: DEFAULT_SEARCH_ROUNDS,
    vectorQuota: DEFAULT_VECTOR_QUOTA_SETTING,
    evidenceMin: DEFAULT_EVIDENCE_MIN,
    evidenceMax: DEFAULT_EVIDENCE_MAX,
    objectRouter: 'on',
};
function clampVectorQuota(value) {
    return Math.min(MAX_VECTOR_QUOTA, Math.max(MIN_VECTOR_QUOTA, Math.round(value)));
}
export function resolveSearchRounds(raw) {
    const record = typeof raw === 'object' && raw !== null && !Array.isArray(raw)
        ? raw
        : {};
    const rounds = record['maxRounds'];
    const quota = record['vectorQuota'];
    const objectRouter = record['objectRouter'];
    const limits = resolveEvidenceLimits(record['evidenceMin'], record['evidenceMax']);
    return {
        maxRounds: typeof rounds === 'number' && Number.isFinite(rounds)
            ? clampSearchRounds(rounds)
            : SEARCH_ROUNDS_DEFAULTS.maxRounds,
        vectorQuota: typeof quota === 'number' && Number.isFinite(quota)
            ? clampVectorQuota(quota)
            : SEARCH_ROUNDS_DEFAULTS.vectorQuota,
        evidenceMin: limits.min,
        evidenceMax: limits.max,
        objectRouter: isObjectRouterMode(objectRouter) ? objectRouter : SEARCH_ROUNDS_DEFAULTS.objectRouter,
    };
}
function isObjectRouterMode(value) {
    return value === 'off' || value === 'shadow' || value === 'on';
}
export function createSearchRoundsStore(options) {
    const fallback = options.fallback ?? SEARCH_ROUNDS_DEFAULTS;
    let current = resolveSearchRounds(options.settings.read('search') ?? fallback);
    return {
        current: () => current,
        save(patch) {
            const raw = typeof patch === 'object' && patch !== null && !Array.isArray(patch)
                ? patch
                : {};
            const next = resolveSearchRounds({ ...current, ...raw });
            if (JSON.stringify(next) === JSON.stringify(current)) {
                return { ok: false, error: 'no-valid-field' };
            }
            const written = options.settings.save('search', next);
            if (written.ok)
                current = next;
            return written.ok ? { ok: true, settings: next } : { ok: false, error: written.error };
        },
    };
}
