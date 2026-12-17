import type { InferPort } from '../llm/gateway.js';
import { type FactCandidate, type FactGuardReviewPort, type SelfFactCandidate } from './consolidation_facts.js';
import type { ConsolidationFailure } from './consolidation_verdict.js';
import type { ConsolidationTurn } from './consolidation_spans.js';
export interface CardBackfillExtractInput {
    infer: InferPort;
    factGuard?: FactGuardReviewPort;
    turns: ConsolidationTurn[];
    who?: string;
    scope?: string;
    from: string;
    to: string;
    pronoun?: string;
    onPrompt?: (prompt: {
        system: string;
        sent: string;
    }) => void;
}
export type CardBackfillExtractResult = {
    ok: true;
    facts: FactCandidate[];
    selfFacts: SelfFactCandidate[];
    prompt: {
        system: string;
        sent: string;
    };
} | {
    ok: false;
    failure: ConsolidationFailure;
    reason: string;
    prompt: {
        system: string;
        sent: string;
    };
};
export declare function extractCardBackfillWindow(input: CardBackfillExtractInput): Promise<CardBackfillExtractResult>;
