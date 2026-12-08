import { type LookupContext, type MemoryHit } from './lookup_kernel.js';
export interface ChunkSupplement {
    hits: MemoryHit[];
    candidates: number;
    selected: number;
}
export declare function chunkSupplement(ctx: LookupContext, existing: MemoryHit[], max: number): ChunkSupplement;
export declare function appendChunks(hits: MemoryHit[], ctx: LookupContext): MemoryHit[];
