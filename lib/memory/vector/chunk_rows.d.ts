import type { DatabaseSync } from 'node:sqlite';
export declare const CHUNK_INDEX_VERSION = 2;
export declare function chunkRowsReady(db: DatabaseSync, model: string): boolean;
export interface ChunkVectorUpsert {
    key: string;
    hash: string;
    vector: Float32Array;
}
export interface ChunkRowsWriteResult {
    changed: boolean;
    vacuum: boolean;
}
export declare function writeChunkRows(db: DatabaseSync, meta: {
    model: string;
    dim: number;
    builtAt: string;
    keys: string[];
    hashes: string[];
}, vectors: Float32Array): ChunkRowsWriteResult;
export declare function applyChunkRows(db: DatabaseSync, model: string, dim: number, upserts: ChunkVectorUpsert[], deletes: string[], builtAt: string): {
    upserted: number;
    deleted: number;
};
export declare function clearChunkRows(db: DatabaseSync): void;
export interface ChunkSyncView {
    keys: string[];
    hashes: string[];
    vectorInto: (key: string, target: Float32Array, offset: number) => boolean;
}
export declare function readChunkSyncView(db: DatabaseSync, version: number): ChunkSyncView | undefined;
export declare function searchChunkRows(db: DatabaseSync, vector: Float32Array, labels: Uint8Array, limit: number): Array<{
    key: string;
    score: number;
}>;
export declare function chunkRowsStat(db: DatabaseSync): {
    count: number;
    builtAt?: string;
    bytes: number;
};
export declare function auditChunkRows(db: DatabaseSync): {
    expected: number;
    actual: number;
    vectors: number;
    ok: boolean;
};
