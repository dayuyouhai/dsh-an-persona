import type { DatabaseSync } from 'node:sqlite';
import type { DbHandle } from './connect.js';
export interface ChunkRow {
    id: string;
    kind: string;
    scope: string;
    personId: string;
    conversationId: string;
    recordId: string;
    at: string;
    text: string;
    messageIds: string[];
}
export interface ChunkSearchOptions {
    scope?: string;
    since?: string;
    until?: string;
    limit?: number;
}
export interface ChunkSource {
    all(): ChunkRow[];
    search?(query: string, options?: ChunkSearchOptions): ChunkRow[];
    byIds?(ids: string[], options?: ChunkSearchOptions): ChunkRow[];
    byScope?(scope: string, options?: ChunkSearchOptions): ChunkRow[];
    idsAfter?(afterId: string, limit?: number): string[];
}
export interface ChunkStore extends ChunkSource {
    count(): number;
}
export declare function ensureChunkTable(db: DatabaseSync): void;
export declare function syncChunkFtsMap(db: DatabaseSync): boolean;
export declare function writeChunkFts(db: DatabaseSync, chunkId: string, text: string): void;
export declare function deleteChunkFts(db: DatabaseSync, chunkId: string): void;
export declare function deleteEpisodeFts(db: DatabaseSync, conversationId: string): void;
export declare function rebuildChunkFts(db: DatabaseSync): number;
export declare function createChunkStore(handle: DbHandle): ChunkStore;
