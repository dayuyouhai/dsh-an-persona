import { type LookupDeps, type LookupRequest, type MemoryHit } from './lookup_kernel.js';
export type { LookupScope, LookupRequest, LookupDeps, LookupKind, MemoryHit } from './lookup_kernel.js';
export { hitsText } from './lookup_kernel.js';
export declare function createLookup(deps: LookupDeps): (request: LookupRequest) => MemoryHit[];
