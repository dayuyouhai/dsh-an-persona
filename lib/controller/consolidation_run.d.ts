import type { InferPort } from '../llm/gateway.js';
import type { Disposition } from '../memory/disposition.js';
import type { FactQuote, ImpressionKind } from '../memory/people_belief.js';
import { type FactCandidate, type FactGuardReviewPort, type SelfFactCandidate } from './consolidation_facts.js';
import type { RelationScore } from '../memory/people.js';
import type { ConsolidationTurn } from './consolidation_spans.js';
import type { ConsolidationFailure } from './consolidation_verdict.js';
export type { ConsolidationTurn } from './consolidation_spans.js';
export interface ConsolidationDeps {
    infer: InferPort;
    factGuard?: FactGuardReviewPort;
    turns: ConsolidationTurn[];
    from: string;
    to: string;
    who?: string;
    scope?: string;
    counterpartPronoun?: string;
    observations?: () => Array<{
        text: string;
    }>;
    knownEvents?: () => Array<{
        id: string;
        title: string;
        at: string;
    }>;
    knownPending?: () => Array<{
        id: string;
        text: string;
        kind: string;
    }>;
    knownJudgments?: () => Array<{
        id: string;
        text: string;
        kind: string;
    }>;
    knownFacts?: () => Array<{
        id: string;
        text: string;
    }>;
    knownGrowth?: () => Array<{
        id: string;
        why: string;
    }>;
    growthLimit?: () => number;
    knownTerms?: () => Array<{
        id: string;
        why: string;
    }>;
    knownSelfTerms?: () => Array<{
        id: string;
        why: string;
    }>;
    knownSelfRefs?: () => Array<{
        id: string;
        why: string;
    }>;
    marks?: Array<{
        at: string;
        title: string;
    }>;
    idleTimeoutMs?: number;
    resolveLocalIdleTimeoutMs?: () => number | undefined;
    maxWaitMs?: number;
}
export interface ConsolidationResult {
    reason?: string;
    failure?: ConsolidationFailure;
    prompt?: {
        system: string;
        sent: string;
    };
    terms: Array<{
        text: string;
        why: string;
        replaces?: string;
    }>;
    selfTerms: Array<{
        text: string;
        why: string;
    }>;
    selfRefs: Array<{
        text: string;
        why: string;
        replaces?: string;
    }>;
    prefer?: string;
    disposition?: Disposition & {
        why: string;
    };
    relation?: RelationScore;
    impressions?: Array<{
        kind: ImpressionKind;
        text: string;
        why: string;
        weight: number;
        replaces?: string;
        quotes?: FactQuote[];
    }>;
    facts?: FactCandidate[];
    selfFacts?: SelfFactCandidate[];
    confirmed?: string[];
    todoDrafts?: Array<{
        text: string;
        why: string;
        quote?: string;
        action?: string;
        done?: string;
    }>;
    closes?: string[];
    ungrow?: string[];
    adopt?: string[];
    unterm?: string[];
    selfUnterm?: string[];
    selfRefUnterm?: string[];
    observe?: {
        text: string;
        why: string;
    };
    own?: {
        text: string;
        why: string;
    };
    ownSettled?: boolean;
}
export declare function renderScript(turns: ConsolidationTurn[], marks: Array<{
    at: string;
    title: string;
}>, ta: string): {
    text: string;
    turnEnds: string[];
};
export declare function consolidateRounds(deps: ConsolidationDeps): Promise<ConsolidationResult>;
