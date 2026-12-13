import type { ModelSettingsStore } from '../../config/model_settings.js';
import type { FactNliJudge, FactNliStatus, FactNliVerdict } from '../../memory/fact_nli.js';
import type { FactClaimRow, FactClaimStore } from '../../memory/fact_claim_store.js';
import type { DatabaseSync } from 'node:sqlite';
import type { FactGuardReviewPort } from '../../controller/consolidation_facts.js';
export interface FactGuardPort extends FactGuardReviewPort {
    runNow(): Promise<{
        ran: boolean;
        reason?: 'busy' | 'off' | 'no-db';
        checked: number;
        active: number;
        rejected: number;
        disputed: number;
        pending: number;
    }>;
    status(): FactGuardStatusView;
    ready(): boolean;
    checkText(rows: ReadonlyArray<{
        quote: string;
        claim: string;
    }>): Promise<ReadonlyArray<FactNliVerdict> | {
        error: string;
    }>;
    reload(): Promise<FactNliStatus>;
    list(filter: {
        status?: string;
        reason?: string;
        limit?: number;
        offset?: number;
    }): FactClaimRow[];
    get(id: string): FactClaimRow | undefined;
    events(id: string): ReturnType<FactClaimStore['events']>;
    reviewClaim(id: string, action: 'recheck' | 'confirm' | 'reject' | 'dispute'): Promise<{
        ok: boolean;
        error?: string;
    }>;
    stop(): void;
    dispose(): Promise<void>;
}
export interface FactGuardStatusView {
    mode: 'off' | 'local';
    target: string;
    threshold: number;
    model: FactNliStatus;
    pending: number;
    active: number;
    rejected: number;
    disputed: number;
    superseded: number;
    lastAt: string;
    running: boolean;
    byReason: Record<string, number>;
    recent: FactClaimRow[];
}
export interface FactGuardDeps {
    db?: DatabaseSync;
    judge: FactNliJudge;
    settings: ModelSettingsStore;
    note: (...messages: string[]) => void;
    now?: () => Date;
    personOf?: (scope: string) => string;
    enabled?: () => boolean;
}
export declare function createFactGuard(deps: FactGuardDeps): FactGuardPort;
