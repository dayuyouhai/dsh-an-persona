import { type Ledger } from '../memory/db/ledger.js';
import type { SharePage } from './share_page.js';
export declare const SHARE_SOURCE_COOLDOWN_MS: number;
export declare const SHARE_PENDING_COOLDOWN_MS: number;
export declare const SHARE_MIN_GAP_MS: number;
export interface ShareSourceState {
    citedAt?: string;
    shownAt?: string;
}
export interface ShareLedgerData {
    lastShareAt?: string;
    lastPage?: string;
    lastPageAt?: string;
    sources: Record<string, ShareSourceState>;
}
export interface ShareLedger {
    lastShareAt(): string | undefined;
    samePage(page: SharePage): boolean;
    isCooling(id: string, pending: boolean, now: number): boolean;
    recordPage(page: SharePage, at: string): void;
    recordShare(source: string | undefined, at: string): void;
}
export declare function createShareLedger(ledger: Ledger): ShareLedger;
