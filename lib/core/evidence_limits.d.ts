export declare const MIN_EVIDENCE_ITEMS = 1;
export declare const MAX_EVIDENCE_ITEMS = 24;
export declare const DEFAULT_EVIDENCE_MIN = 3;
export declare const DEFAULT_EVIDENCE_MAX = 5;
export interface EvidenceLimits {
    min: number;
    max: number;
}
export declare function resolveEvidenceCount(raw: unknown, fallback: number): number;
export declare function resolveEvidenceLimits(minRaw: unknown, maxRaw: unknown): EvidenceLimits;
