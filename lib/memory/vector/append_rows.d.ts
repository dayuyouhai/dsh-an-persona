import type { DatabaseSync } from 'node:sqlite';
export interface AppendBatch {
    keys: string[];
    hashes: string[];
    codes: Int8Array;
    scales: Float32Array;
}
export declare function appendAnchor(db: DatabaseSync, scope: string, model: string, version: number): {
    generation: number;
    points: number;
} | undefined;
export declare function appendRows(db: DatabaseSync, scope: string, generation: number, startIdx: number, batch: AppendBatch, dim: number): Set<number>;
