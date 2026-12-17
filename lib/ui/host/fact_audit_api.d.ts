import type { FactClaimRow } from '../../memory/fact_claim_store.js';
export interface FactGuardApi {
    status(): {
        mode: 'off' | 'local';
        target: string;
        threshold: number;
        model: {
            state: string;
            reason?: string;
            model?: string;
            labels?: string[];
        };
        pending: number;
        active: number;
        rejected: number;
        disputed: number;
        superseded: number;
        lastAt: string;
        running: boolean;
        byReason: Record<string, number>;
        recent: FactClaimRow[];
    };
    list(filter: {
        status?: string;
        reason?: string;
        limit?: number;
        offset?: number;
    }): FactClaimRow[];
    get(id: string): FactClaimRow | undefined;
    events(id: string): Array<{
        at: string;
        actor: string;
        action: string;
        fromStatus: string;
        toStatus: string;
        reasonCode: string;
        note: string;
    }>;
    reviewClaim(id: string, action: 'recheck' | 'confirm' | 'reject' | 'dispute'): Promise<{
        ok: boolean;
        error?: string;
    }>;
    runNow(): Promise<{
        ran: boolean;
        reason?: 'busy' | 'off' | 'no-db';
        checked: number;
        active: number;
        rejected: number;
        disputed: number;
        pending: number;
    }>;
    reload(): Promise<{
        state: string;
        reason?: string;
        model?: string;
    }>;
}
