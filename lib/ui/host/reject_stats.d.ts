import { type Ledger } from '../../memory/db/ledger.js';
export interface RejectStats {
    total: number;
    days: Record<string, number>;
    sources: Record<string, number>;
    purposes: Record<string, number>;
    lastAt?: string;
    lastSource?: string;
    lastPurpose?: string;
}
export interface RejectStatsView {
    total: number;
    today: number;
    sources: Array<{
        source: string;
        count: number;
    }>;
    purposes: Array<{
        purpose: string;
        count: number;
    }>;
    lastAt?: string;
    lastSource?: string;
    lastPurpose?: string;
}
export interface RejectStatsStore {
    record(source: string, at?: string, purpose?: string): void;
    snapshot(): RejectStatsView;
}
export declare function createRejectStatsStore(options: {
    ledger: Ledger;
}): RejectStatsStore;
