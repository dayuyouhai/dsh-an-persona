import { type RecordsDb } from './db/store.js';
import { type LookupContext, type MemoryHit } from './lookup_kernel.js';
export declare function genericKinds(records: RecordsDb): string[];
export declare function renderRecords(ctx: LookupContext): MemoryHit[];
