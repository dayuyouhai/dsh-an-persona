import { type LookupContext, type MemoryHit } from './lookup_kernel.js';
export declare const SELF_KEYS: readonly ["mood", "thought", "own", "relation"];
export declare function renderSelf(ctx: LookupContext): MemoryHit[];
