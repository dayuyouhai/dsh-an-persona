import type { DatabaseSync } from 'node:sqlite';
import type { VectorBatch, VectorIndex, VectorScope } from './store.js';
export declare function ensureVectorSnapshot(db: DatabaseSync): void;
export interface SnapshotExpect {
    version: number;
    dim: number;
    model: string;
    generation: number;
    points: number;
    builtAt?: string;
}
export interface SnapshotGeneration {
    generation: number;
    model: string;
    dim: number;
    points: number;
    builtAt: string;
    fragments: number;
}
export declare function listSnapshotGenerations(db: DatabaseSync, scope: VectorScope): SnapshotGeneration[];
export declare function readSnapshotIndex(db: DatabaseSync, scope: VectorScope, expect: SnapshotExpect): VectorIndex | undefined;
export declare function writeSnapshotIndex(db: DatabaseSync, scope: VectorScope, index: Pick<VectorIndex, 'meta' | 'codes' | 'scales'>): void;
export declare function appendSnapshotIndex(db: DatabaseSync, scope: VectorScope, meta: {
    model: string;
    builtAt: string;
    generation: number;
}, start: number, batch: VectorBatch & {
    keys: string[];
    hashes: string[];
}): boolean;
export declare function clearSnapshot(db: DatabaseSync, scope: VectorScope, generation?: number): void;
