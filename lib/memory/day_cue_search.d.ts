import type { LookupRequest, MemoryHit } from './lookup_kernel.js';
import type { RecordsDb } from './db/store.js';
import type { DaySummaryStore } from './day_summary.js';
export type DayCueSearch = (query: string) => Promise<string[]>;
export declare function createDayCueSearcher(deps: {
    lookup: (request: LookupRequest) => MemoryHit[];
    vectorize: (request: LookupRequest) => Promise<LookupRequest>;
    records: Pick<RecordsDb, 'searchCues' | 'searchKeys'>;
    store: Pick<DaySummaryStore, 'get'>;
}): DayCueSearch;
