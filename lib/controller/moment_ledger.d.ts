import { type Ledger } from '../memory/db/ledger.js';
import type { SaidMark } from './moment_page.js';
type SaidValue = SaidMark | string;
export interface MomentLedgerData {
    lastSpokeAt?: string;
    said?: Record<string, SaidValue>;
}
export interface MomentLedger {
    lastSpokeAt(): string | undefined;
    saidOf(id: string): SaidMark | undefined;
    recentSaid(limit: number): string[];
    recordSpoke(at: string, source?: string): void;
}
export declare function createMomentLedger(ledger: Ledger): MomentLedger;
export {};
