import type { DatabaseSync } from 'node:sqlite';
export declare function writeRecordFts(db: DatabaseSync, rid: number, text: string): void;
export declare function deleteRecordFts(db: DatabaseSync, rid: number): void;
export declare function deleteRecordFtsRows(db: DatabaseSync, rids: number[]): void;
export interface RedundantFtsSweep {
    removed: number;
    remaining: number;
    kinds: Array<{
        kind: string;
        rows: number;
    }>;
    error?: string;
}
export declare const ORPHAN_FTS_KIND = "orphan";
export declare function sweepRedundantRecordFts(db: DatabaseSync, options: {
    kinds: readonly string[];
    limit?: number;
}): RedundantFtsSweep;
