import type { DatabaseSync } from 'node:sqlite';
import { type FactQuote } from './fact_quote.js';
export type FactClaimStatus = 'pending' | 'active' | 'rejected' | 'disputed' | 'superseded';
export interface FactClaimSeed {
    id: string;
    who: string;
    personId: string;
    claim: string;
    expr: string;
    quote: string;
    quotes: FactQuote[];
    chatId: string;
    quoteAt: string;
    quoteVerified: boolean;
    status: FactClaimStatus;
    reasonCode: string;
    evidence: string;
    verifier: string;
    nliLabel: string;
    nliConfidence: number;
    nliMargin: number;
    modelHash: string;
    slot: string;
    value: string;
    singleValue: number;
    statementId: string;
    source: string;
    revisionOf: string;
    polarity: string;
    validFrom: string;
    validTo: string;
    attempts: number;
    lastError: string;
    nextAt: string;
}
export interface FactClaimRow extends FactClaimSeed {
    legacyQuotes?: string[];
    impressionId: string;
    supersededBy: string;
    reviewedBy: string;
    reviewedAt: string;
    createdAt: string;
    updatedAt: string;
    verifiedAt: string;
}
export interface FactClaimCounts {
    pending: number;
    active: number;
    rejected: number;
    disputed: number;
    superseded: number;
    lastAt: string;
    byReason: Record<string, number>;
    recent: FactClaimRow[];
}
export interface FactClaimPatch {
    quotes?: FactQuote[];
    status?: FactClaimStatus;
    personId?: string;
    reasonCode?: string;
    claim?: string;
    expr?: string;
    evidence?: string;
    verifier?: string;
    nliLabel?: string;
    nliConfidence?: number;
    nliMargin?: number;
    modelHash?: string;
    slot?: string;
    value?: string;
    singleValue?: number;
    statementId?: string;
    source?: string;
    revisionOf?: string;
    polarity?: string;
    validFrom?: string;
    validTo?: string;
    attempts?: number;
    lastError?: string;
    nextAt?: string;
    impressionId?: string;
    supersededBy?: string;
    reviewedBy?: string;
    reviewedAt?: string;
    verifiedAt?: string;
}
export interface FactClaimStore {
    insert(seeds: FactClaimSeed[], options?: {
        dedupe?: boolean;
    }): FactClaimRow[];
    findByEvidence(input: {
        who: string;
        chatId: string;
        quote: string;
        quoteAt: string;
    }): FactClaimRow | undefined;
    pending(limit: number, now?: Date): FactClaimRow[];
    get(id: string): FactClaimRow | undefined;
    list(filter: {
        status?: string;
        reason?: string;
        limit?: number;
        offset?: number;
    }): FactClaimRow[];
    counts(): FactClaimCounts;
    activesInSlot(personId: string, slot: string, excludeId: string): FactClaimRow[];
    attachEvidence(id: string, incoming: FactQuote[]): FactClaimRow | undefined;
    mark(id: string, patch: FactClaimPatch): boolean;
    attach(id: string, impressionId: string): boolean;
    event(input: {
        claimId: string;
        actor: string;
        action: string;
        fromStatus?: string;
        toStatus?: string;
        reasonCode?: string;
        note?: string;
    }): void;
    events(id: string, limit?: number): Array<{
        at: string;
        actor: string;
        action: string;
        fromStatus: string;
        toStatus: string;
        reasonCode: string;
        note: string;
    }>;
    verify(): string[];
    close(): void;
}
export declare function createFactClaimStore(db: DatabaseSync | undefined, options?: {
    now?: () => Date;
}): FactClaimStore;
