import type { DatabaseSync } from 'node:sqlite';
import { type FactExpr } from './fact_expr.js';
import { type FactClaimRow, type FactClaimStore } from './fact_claim_store.js';
export interface FactReviseInput {
    value?: string;
    expr?: FactExpr;
    statementId?: string;
    reason?: string;
}
export type FactReviseResult = {
    ok: true;
    claim: FactClaimRow;
} | {
    ok: false;
    error: string;
};
export interface FactLedger extends FactClaimStore {
    revise(id: string, input: FactReviseInput): FactReviseResult;
    retract(id: string, reason?: string): FactReviseResult;
    hasActiveFor(personId: string): boolean;
}
export declare function createFactLedger(db: DatabaseSync | undefined, store?: FactClaimStore): FactLedger;
