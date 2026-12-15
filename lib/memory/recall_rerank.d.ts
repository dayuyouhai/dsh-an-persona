import type { MemoryHit } from './lookup_hit.js';
export declare const POINTER_CHARS = 90;
export interface PointerRow {
    hit: MemoryHit;
    full: string;
}
export declare function contentKeyOf(hit: MemoryHit): string;
export declare function handleOf(hit: MemoryHit): string;
export declare function usableHit(hit: MemoryHit): boolean;
export declare function pointerLineOf(hit: MemoryHit, handle: string, chars?: number): string;
export declare function sharesQuery(text: string, tokens: string[]): boolean;
export interface PickFactsOptions {
    query: string;
    muted: ReadonlySet<string>;
    max?: number;
    maxDerived?: number;
    gate?: 'strict' | 'wide';
}
export declare function pickFacts(hits: MemoryHit[], options: PickFactsOptions): PointerRow[];
