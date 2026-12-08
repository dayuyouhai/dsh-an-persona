import type { DbHandle } from './db/connect.js';
export declare const CALIBRATION_VERSION = "cal-v1";
export type RecallVerdict = 'hit' | 'none' | 'same' | 'diff' | 'skip';
export interface RecallLabel {
    id: string;
    queryHash: string;
    queryAt: string;
    scope: string;
    pickedKey: string;
    verdict: RecallVerdict;
    askedAt: string;
    answeredAt: string;
    configVersion: string;
}
export interface RecallLabelCounts {
    hit: number;
    none: number;
    same: number;
    diff: number;
    skip: number;
    total: number;
}
export interface RecallLabelStore {
    ids(): Set<string>;
    list(): RecallLabel[];
    counts(): RecallLabelCounts;
    add(label: RecallLabel): boolean;
}
export declare function createRecallLabelStore(handle: DbHandle): RecallLabelStore;
