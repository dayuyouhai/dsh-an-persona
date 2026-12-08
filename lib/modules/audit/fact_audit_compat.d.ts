import type { FactNliStatus } from '../../memory/fact_nli.js';
export type FactAuditStatus = 'pending' | 'active' | 'rejected' | 'disputed' | 'superseded';
export interface FactAuditStatusView {
    mode: 'off' | 'local';
    target: string;
    model: FactNliStatus;
    pending: number;
    active: number;
    rejected: number;
    disputed: number;
    superseded: number;
    lastAt: string;
    running: boolean;
    recent: Array<{
        who: string;
        claim: string;
        quote: string;
        status: FactAuditStatus;
        evidence: string;
        lastError: string;
        updatedAt: string;
    }>;
}
export interface FactAuditRunResult {
    ran: boolean;
    reason?: 'busy' | 'off' | 'no-model' | 'nli-error';
    checked?: number;
    supported?: number;
    rejected?: number;
    disputed?: number;
    error?: string;
}
export interface FactAuditPort {
    runNow(): Promise<FactAuditRunResult>;
    status(): FactAuditStatusView;
    reload(): Promise<FactNliStatus>;
    dispose(): Promise<void>;
}
