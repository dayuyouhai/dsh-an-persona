import type { FactClaimStore } from '../memory/fact_claim_store.js';
import type { FactCandidate } from './consolidation_facts.js';
export interface FactClaimsApplyDeps {
    factClaims?: FactClaimStore;
}
export declare function applyFactClaims(deps: FactClaimsApplyDeps, facts: FactCandidate[], activeFacts: FactCandidate[], scope: string, personId: string, nowIso?: string, options?: {
    skipRejected?: boolean;
}): void;
