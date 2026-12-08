export const MIN_EVIDENCE_ITEMS = 1;
export const MAX_EVIDENCE_ITEMS = 24;
export const DEFAULT_EVIDENCE_MIN = 3;
export const DEFAULT_EVIDENCE_MAX = 5;
export function resolveEvidenceCount(raw, fallback) {
    if (typeof raw !== 'number' || !Number.isFinite(raw))
        return fallback;
    return Math.min(MAX_EVIDENCE_ITEMS, Math.max(MIN_EVIDENCE_ITEMS, Math.round(raw)));
}
export function resolveEvidenceLimits(minRaw, maxRaw) {
    const min = resolveEvidenceCount(minRaw, DEFAULT_EVIDENCE_MIN);
    const max = resolveEvidenceCount(maxRaw, DEFAULT_EVIDENCE_MAX);
    return max < min ? { min, max: min } : { min, max };
}
