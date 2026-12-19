import type { MaybeRunOutcome } from './consolidation_batch.js';
import type { ConsolidationResult } from './consolidation_run.js';
import { type Watermark } from '../memory/watermark.js';
import type { Ledger } from '../memory/db/ledger.js';
import type { Disposition, DispositionReading } from '../memory/disposition.js';
import { type EventLog } from '../memory/events.js';
import type { PeopleRuntime } from '../memory/people_runtime.js';
import type { InferPort } from '../llm/gateway.js';
import type { SessionSummaryStore } from '../memory/session_summary.js';
import type { FactClaimStore } from '../memory/fact_claim_store.js';
import type { SubjectiveLog } from '../memory/subjective.js';
import type { FactGuardReviewPort } from './consolidation_facts.js';
export interface ChatSource {
    page(options: {
        limit: number;
    }): {
        messages: Array<{
            id?: string;
            at: string;
            role: 'user' | 'persona';
            text: string;
        }>;
    };
}
export interface ConsolidationBatchInfo {
    from: string;
    to: string;
    turns: number;
    scope: string;
    boundary?: string;
}
export interface ConsolidationWiringDeps {
    ledger: Ledger;
    chat: ChatSource;
    chatOf?: (scope: string) => ChatSource;
    scopes?: () => string[];
    people: PeopleRuntime;
    events: EventLog;
    disposition: () => DispositionReading;
    applyDisposition: (score: Disposition & {
        why: string;
    }, basedOn: string[]) => void;
    applyOwn: (input: {
        text: string;
        why: string;
    }, basedOn: string[]) => boolean;
    settleOwn?: (reason: string) => boolean;
    applyObserve?: (input: {
        text: string;
        why: string;
    }, basedOn: string[]) => string | undefined;
    dropGrowth?: (text: string) => boolean;
    setTermPref?: (text: string) => void;
    noteTermHeard?: (text: string) => void;
    factGuard?: FactGuardReviewPort;
    factClaims?: FactClaimStore;
    subjective?: SubjectiveLog;
    transact?: (work: () => void) => void;
    observations?: () => Array<{
        text: string;
    }>;
    applyAdopt?: (text: string) => {
        ok: boolean;
        error?: string;
    };
    knownPending?: () => Array<{
        id: string;
        text: string;
        kind: string;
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
    growth?: {
        read(): Array<{
            text: string;
            why: string;
        }>;
    };
    infer: InferPort;
    canRun: () => boolean;
    enabled: () => boolean;
    sessionSummary?: SessionSummaryStore;
    onBatchApplied?: (result: ConsolidationResult, batch: ConsolidationBatchInfo) => void;
    retryPolicy?: () => {
        retry: boolean;
        maxRetries: number;
    };
    note: (...messages: string[]) => void;
    trace: (entry: {
        input: string;
        raw?: string;
        reason: string;
        ms: number;
        ok?: boolean;
        system?: string;
        sent?: string;
    }) => void;
}
export interface ConsolidationWiring {
    watermark: Watermark;
    lastAt(): string;
    pendingMarks(): number;
    problems(): string[];
    busy(): boolean;
    mark(title: string, basedOn: string[]): void;
    maybeRun(options?: {
        idle?: boolean;
        scope?: string;
        flush?: boolean;
        force?: boolean;
    }): Promise<MaybeRunOutcome>;
    retry(): number;
    stuckLines(): Array<{
        scope: string;
        holes: number;
        skipped: number;
    }>;
    mergeJudgments(): Promise<{
        merged: number;
        groups: number;
        reason?: string;
    }>;
    sweep(): Promise<void>;
}
export declare function createConsolidationWiring(deps: ConsolidationWiringDeps): ConsolidationWiring;
export declare function retryPolicyOf(store: {
    current(): {
        retry: boolean;
        maxRetries: number;
    };
}): () => {
    retry: boolean;
    maxRetries: number;
};
export interface ConsolidationRepairReport {
    retried: number;
    holes: number;
    started: boolean;
}
export declare function retrySkippedAction(wiring: ConsolidationWiring): () => Promise<ConsolidationRepairReport>;
export declare function applyResult(deps: ConsolidationWiringDeps, result: ConsolidationResult, scope?: string): void;
