import { type FactExpr } from '../memory/fact_expr.js';
import type { FactQuote, ImpressionKind } from '../memory/people_belief.js';
import type { ConsolidationTurn } from './consolidation_spans.js';
import type { FactDraft } from './consolidation_parse.js';
import type { FactClaimStore } from '../memory/fact_claim_store.js';
export interface FactReview {
    id: string;
    status: 'pending' | 'active' | 'rejected' | 'disputed' | 'superseded';
    reasonCode: string;
    evidence: string;
    verifier: string;
    quoteVerified: boolean;
    nliLabel: string;
    nliConfidence: number;
    nliMargin: number;
    modelHash: string;
    validFrom: string;
    validTo: string;
    conflictIds?: string[];
    supersedeIds?: string[];
}
export interface FactCandidate {
    text: string;
    claim: string;
    expr?: FactExpr;
    slot?: string;
    value?: string;
    why: string;
    weight: number;
    quotes: FactQuote[];
    replaces?: string;
    review?: FactReview;
}
export interface FactGuardReviewPort {
    review(input: {
        who: string;
        facts: FactCandidate[];
        turns: ConsolidationTurn[];
        pronoun?: string;
    }): Promise<FactCandidate[]>;
    readonly claimStore: FactClaimStore;
}
export declare function collectFacts(drafts: FactDraft[], turns: ConsolidationTurn[], pronoun?: string): FactCandidate[];
export interface ImpressionDraft {
    kind: ImpressionKind;
    text: string;
    why: string;
    weight: number;
    quote?: string;
    replaces?: string;
}
export declare function collectDislikes(drafts: ImpressionDraft[], turns: ConsolidationTurn[]): Array<ImpressionDraft & {
    quotes?: FactQuote[];
}>;
export declare function groundImpressions(drafts: ImpressionDraft[], turns: ConsolidationTurn[]): Array<ImpressionDraft & {
    quotes?: FactQuote[];
}>;
export declare function collectReviewedFacts(drafts: FactDraft[], turns: ConsolidationTurn[], who: string, guard?: FactGuardReviewPort, pronoun?: string): Promise<FactCandidate[]>;
