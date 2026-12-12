import type { DbHandle } from '../db/connect.js';
import type { ChunkSource } from '../db/chunk_store.js';
import { type VectorChange, type VectorOutboxStatus } from '../db/vector_outbox.js';
import { type VectorStore } from './store.js';
import type { Embedder } from './embedder.js';
export interface VectorDrainResult {
    processed: number;
    failed: number;
    pending: number;
    dead: number;
    error?: string;
}
export interface VectorOutbox {
    enqueue(changes: VectorChange[]): void;
    seedAll(): number;
    drain(limit?: number): Promise<VectorDrainResult>;
    reset(): void;
    status(): VectorOutboxStatus;
}
export declare function createVectorOutbox(handle: DbHandle, embedder: Embedder, store: VectorStore, chunks: ChunkSource, runtimeKey: string): VectorOutbox;
