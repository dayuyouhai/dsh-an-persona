import { type Ledger } from '../memory/db/ledger.js';
export interface MomentLedgerData {
    lastSpokeAt?: string;
    said?: Record<string, string>;
}
export interface MomentLedger {
    lastSpokeAt(): string | undefined;
    saidAt(id: string): string | undefined;
    recordSpoke(at: string, source?: string): void;
}
export declare function createMomentLedger(ledger: Ledger): MomentLedger;
