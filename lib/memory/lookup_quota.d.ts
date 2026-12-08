export declare const DEFAULT_VECTOR_QUOTA = 2;
export interface QuotaSelection<T> {
    rows: T[];
    literalSelected: number;
    vectorSelected: number;
    vectorSlots: number;
}
export declare function vectorSlotsFor(limit: number, quota: number): number;
export declare function pickWithQuota<T>(input: {
    literal: T[];
    vector: T[];
    keyOf: (item: T) => string;
    strong: (item: T) => boolean;
    limit: number;
    quota: number;
}): QuotaSelection<T>;
