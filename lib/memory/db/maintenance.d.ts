import type { DbHandle } from './connect.js';
import { type Ledger } from './ledger.js';
import { type CompactNeed } from './compact.js';
export interface MaintenanceReport {
    v: number;
    at: string;
    problems: string[];
    notes?: string[];
    records: number;
    indexed: number;
    vectors: number;
    gap?: {
        missing: number;
        redundant: number;
    };
    swept?: number;
    dbBytes?: number;
    walBytes?: number;
    compact?: CompactNeed;
}
export interface DbMaintenance {
    due(now?: number): boolean;
    run(now?: number): MaintenanceReport | undefined;
    refresh(): MaintenanceReport | undefined;
    compact(): CompactNeed;
    last(): MaintenanceReport | undefined;
}
export declare function createDbMaintenance(options: {
    handle?: DbHandle;
    indexHandle?: DbHandle;
    ledger: Ledger;
    idleMs?: () => number | undefined;
}): DbMaintenance;
