import type { RecordsDb, KindStat } from './store.js';
export declare const REVIEW_THRESHOLD: {
    readonly records: 100000;
    readonly bytes: number;
};
export interface RetentionThresholds {
    records: number;
    bytes: number;
}
export interface ColdSnapshot {
    records: number;
    indexed: number;
    bytes: number;
    vectorRows: number;
    kinds: KindStat[];
    oldestAt: string;
    newestAt: string;
    spanDays: number;
    recordsRatio: number;
    bytesRatio: number;
    reviewDue: boolean;
}
export declare function coldSnapshot(db: RecordsDb | undefined, vectorRows: number, now?: Date, thresholds?: RetentionThresholds): ColdSnapshot | undefined;
export declare function formatBytes(bytes: number): string;
