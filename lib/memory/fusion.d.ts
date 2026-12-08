export interface FusionChannel<T> {
    name: string;
    items: T[];
    weight?: number;
}
export interface FusionHit<T> {
    item: T;
    score: number;
    channels: string[];
}
export declare function fuseRanked<T>(channels: FusionChannel<T>[], keyOf: (item: T) => string, limit: number, k?: number): FusionHit<T>[];
export declare function fuseWeighted<T>(channels: FusionChannel<T>[], keyOf: (item: T) => string, limit: number): FusionHit<T>[];
