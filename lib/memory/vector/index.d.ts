import type { Embedder } from './embedder.js';
import { VECTOR_MODEL } from './space.js';
import { type VectorScope, type VectorStore } from './store.js';
export { VECTOR_MODEL };
export declare function embeddingTextOf(text: string): string;
export declare function embeddingSegmentsOf(text: string): string[];
export { baseVectorKey } from './score.js';
export interface VectorEntry {
    key: string;
    text: string;
}
export interface BuildProgress {
    scope: VectorScope;
    done: number;
    total: number;
    reused: number;
}
export interface VectorHit {
    key: string;
    score: number;
}
export interface VectorSnapshot {
    scope: VectorScope;
    count: number;
    builtAt?: string;
    bytes: number;
}
export interface VectorEngine {
    sync(scope: VectorScope, entries: VectorEntry[], onProgress?: (progress: BuildProgress) => void): Promise<number>;
    append(scope: VectorScope, entries: VectorEntry[], onProgress?: (progress: BuildProgress) => void): Promise<number | undefined>;
    search(scope: VectorScope, query: string, limit: number): Promise<VectorHit[]>;
    stats(): VectorSnapshot[];
}
export declare function createVectorEngine(embedder: Embedder, store: VectorStore): VectorEngine;
export declare function tooShortForVector(query: string): boolean;
