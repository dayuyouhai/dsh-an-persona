import { type VectorMetaView } from './meta.js';
import { type AppendBatch } from './append_rows.js';
import { type ChunkVectorUpsert } from './chunk_rows.js';
import type { DbHandle } from '../db/connect.js';
import { type RetiredIndexView } from './generation_meta.js';
export declare const VECTOR_SCOPES: readonly ["chat", "chunk", "events", "mind", "subjective", "file", "learn", "records"];
export type VectorScope = (typeof VECTOR_SCOPES)[number];
export interface VectorIndexMeta {
    version: number;
    dim: number;
    model: string;
    generation?: number;
    builtAt: string;
    keys: string[];
    hashes: string[];
}
export interface VectorIndex {
    meta: VectorIndexMeta;
    codes?: Int8Array;
    scales?: Float32Array;
    labels?: Uint8Array;
    centroids?: Float32Array;
    postings?: Uint32Array;
    postingsOffsets?: Uint32Array;
    vectors?: Float32Array;
}
export interface VectorBatch {
    codes: Int8Array;
    scales: Float32Array;
}
export interface VectorStore {
    read(scope: VectorScope): VectorIndex | undefined;
    readForSync?(scope: VectorScope): {
        keys: string[];
        hashes: string[];
        vectorInto: (key: string, target: Float32Array, offset: number) => boolean;
    } | undefined;
    write(scope: VectorScope, meta: Omit<VectorIndexMeta, 'version' | 'dim'>, data: Float32Array | VectorBatch): void;
    applyChunkBatch?(model: string, upserts: ChunkVectorUpsert[], deletes: string[], builtAt: string): {
        upserted: number;
        deleted: number;
    };
    appendBatch?(scope: VectorScope, meta: {
        model: string;
        builtAt: string;
    }, batch: AppendBatch): boolean;
    chunkReady?(model: string): boolean;
    metaOf?(scope: VectorScope): VectorMetaView | undefined;
    stat(scope: VectorScope): {
        count: number;
        builtAt?: string;
        bytes: number;
    };
    audit?(scope: VectorScope): {
        expected: number;
        actual: number;
        vectors: number;
        ok: boolean;
    };
    searchLabels(scope: VectorScope, vector: Float32Array, labels: Uint8Array, limit?: number): Array<{
        key: string;
        score: number;
    }>;
    clear(scope: VectorScope): void;
    retired(): RetiredIndexView[];
    deleteRetired(): {
        generations: number;
        bytes: number;
    };
    activateModel(model: string): {
        scopes: number;
        points: number;
    };
}
export declare function contentHash(text: string): string;
export declare function createVectorStore(handle: DbHandle | undefined): VectorStore;
