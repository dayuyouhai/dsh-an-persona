import type { DatabaseSync } from 'node:sqlite';
import type { DbHandle } from './connect.js';
import type { ChunkSource } from './chunk_store.js';
export declare const VECTOR_OUTBOX_SCOPE = "chunk";
export declare const VECTOR_OUTBOX_MAX_ATTEMPTS = 5;
export declare function ensureVectorOutbox(db: DatabaseSync): void;
export interface VectorChange {
    key: string;
    op: 'upsert' | 'delete';
}
export interface VectorOutboxStatus {
    pending: number;
    lastSeq: number;
    checkpoint: number;
    dead: number;
}
export declare function vectorKeyOfChunk(chunkId: string): string;
export declare function chunkIdOfVectorKey(key: string): string | undefined;
export declare function vectorOutboxStatus(db: DatabaseSync): VectorOutboxStatus;
export declare function enqueueVectorChanges(db: DatabaseSync, changes: VectorChange[]): void;
export declare function seedVectorOutbox(handle: DbHandle, chunks: ChunkSource): number;
export declare function resetVectorOutbox(handle: DbHandle): void;
export interface VectorDeadReplay {
    replayed: number;
    superseded: number;
    remaining: number;
}
export declare function replayVectorDead(handle: DbHandle, limit?: number): VectorDeadReplay;
