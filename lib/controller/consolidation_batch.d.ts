import type { InferPort } from '../llm/gateway.js';
import { type EventLog } from '../memory/events.js';
import type { Watermark } from '../memory/watermark.js';
import { type ConsolidationResult } from './consolidation_run.js';
import type { FactGuardReviewPort } from './consolidation_facts.js';
export interface ConsolidationRunnerDeps {
    canRun: () => boolean;
    infer: InferPort;
    factGuard?: FactGuardReviewPort;
    chat: {
        page(options: {
            limit: number;
            before?: string;
        }): {
            messages: Array<{
                id?: string;
                at: string;
                role: 'user' | 'persona';
                text: string;
            }>;
            hasMore?: boolean;
        };
    };
    events: EventLog;
    watermark: Watermark;
    chatOf?: (scope: string) => ConsolidationRunnerDeps['chat'] | undefined;
    watermarkOf?: (scope: string) => Watermark | undefined;
    scopes?: () => string[];
    hasCard?: (scope: string) => boolean;
    observations?: () => Array<{
        text: string;
    }>;
    knownEvents?: () => Array<{
        id: string;
        title: string;
        at: string;
    }>;
    knownEventsOf?: (scope: string) => Array<{
        id: string;
        title: string;
        at: string;
    }>;
    knownPending?: () => Array<{
        id: string;
        text: string;
        kind: string;
    }>;
    knownPendingOf?: (scope: string) => Array<{
        id: string;
        text: string;
        kind: string;
    }>;
    knownFactsOf?: (scope: string) => Array<{
        id: string;
        text: string;
    }>;
    knownJudgmentsOf?: (scope: string) => Array<{
        id: string;
        text: string;
        kind: string;
    }>;
    counterpartPronounOf?: (scope: string) => string;
    knownGrowth?: () => Array<{
        id: string;
        why: string;
    }>;
    growthLimit?: () => number;
    knownTerms?: () => Array<{
        id: string;
        why: string;
    }>;
    knownTermsOf?: (scope: string) => Array<{
        id: string;
        why: string;
    }>;
    knownSelfTermsOf?: (scope: string) => Array<{
        id: string;
        why: string;
    }>;
    marks?: {
        pending(afterAt: string): Array<{
            at: string;
            title: string;
        }>;
    };
    enabled: () => boolean;
    now?: () => number;
    onApplied: (result: ConsolidationResult, batch: {
        from: string;
        to: string;
        turns: number;
        scope: string;
        boundary?: string;
    }) => void;
    reconcile?: (scope: string, info: {
        added: number;
    }) => Promise<void>;
    note?: (line: string) => void;
    onFailed: (info: {
        from: string;
        to: string;
        reason: string;
        turns: number;
        scope: string;
    }) => void;
    onSkipped?: (info: {
        from: string;
        to: string;
        reason: string;
        attempts: number;
        scope: string;
    }) => void;
    retryPolicy?: () => {
        retry: boolean;
        maxRetries: number;
    };
    maxTurns?: () => number;
    maxIntervalMinutes?: () => number;
    trace: (entry: {
        input: string;
        raw?: string;
        reason: string;
        ms: number;
        ok?: boolean;
        system?: string;
        sent?: string;
    }) => void;
    transact?: (work: () => void) => void;
}
export interface ConsolidationRunner {
    maybeRun(options?: MaybeRunOptions): Promise<MaybeRunOutcome>;
    lastAt(): string;
    pendingMarks(): number;
    busy(): boolean;
}
export interface MaybeRunOptions {
    idle?: boolean;
    scope?: string;
    flush?: boolean;
    force?: boolean;
}
export interface MaybeRunOutcome {
    ran: boolean;
    ok: boolean;
    retrying?: boolean;
    gaveUp?: boolean;
    reason?: string;
}
export declare function createConsolidationRunner(deps: ConsolidationRunnerDeps): ConsolidationRunner;
