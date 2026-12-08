import type { VectorIndex } from './store.js';
export declare function baseVectorKey(key: string): string;
export declare function createIndexScorer(index: VectorIndex, needle: Float32Array): (at: number) => number | undefined;
export declare function createProbedIndexScorer(index: VectorIndex, needle: Float32Array): {
    positions: Uint32Array;
    scoreAt: (at: number) => number | undefined;
} | undefined;
export declare function createKeyScorer(index: VectorIndex, needle: Float32Array): (key: string) => number | undefined;
export declare function topVectorKeys(index: VectorIndex, vector: Float32Array, take: number, allow?: (key: string) => boolean): Array<{
    key: string;
    score: number;
}>;
