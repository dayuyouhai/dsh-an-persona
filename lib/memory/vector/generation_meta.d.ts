import type { DatabaseSync } from 'node:sqlite';
export declare function ensureGenerationMeta(db: DatabaseSync): void;
export interface GenerationMetaInput {
    scope: string;
    generation: number;
    model: string;
    dim: number;
    builtAt: string;
}
export declare function recordGeneration(db: DatabaseSync, input: GenerationMetaInput): void;
export interface RetiredIndexView {
    scope: string;
    generation: number;
    model: string;
    dim: number;
    points: number;
    bytes: number;
    builtAt?: string;
}
export declare function retiredIndexes(db: DatabaseSync): RetiredIndexView[];
export declare function pruneGenerations(db: DatabaseSync, scope: string, activeGeneration: number): void;
export declare function deleteRetiredIndexes(db: DatabaseSync): {
    generations: number;
    bytes: number;
};
export declare function clearGenerationMeta(db: DatabaseSync, scope: string): void;
