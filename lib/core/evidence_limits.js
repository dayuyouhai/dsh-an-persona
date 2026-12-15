export const MIN_EVIDENCE_ITEMS = 1;
export const MAX_EVIDENCE_ITEMS = 24;
export const DEFAULT_EVIDENCE_MIN = 3;
export const DEFAULT_EVIDENCE_MAX = 5;
export const LOOKUP_MAX_FACTOR = 2;
export const MAX_LOOKUP_ITEMS = MAX_EVIDENCE_ITEMS * LOOKUP_MAX_FACTOR;
export const LOOKUP_PER_WORD_MIN = 2;
export const LOOKUP_PER_WORD_MAX = 6;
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
export function resolveLookupMax(evidenceMax) {
    const twice = Number.isFinite(evidenceMax) ? Math.round(evidenceMax * LOOKUP_MAX_FACTOR) : DEFAULT_EVIDENCE_MAX * LOOKUP_MAX_FACTOR;
    return Math.max(1, Math.min(MAX_LOOKUP_ITEMS, twice));
}
export function perWordLookupLimit(lookupMax, wordCount) {
    return Math.max(LOOKUP_PER_WORD_MIN, Math.min(LOOKUP_PER_WORD_MAX, Math.ceil(lookupMax / Math.max(1, wordCount))));
}
