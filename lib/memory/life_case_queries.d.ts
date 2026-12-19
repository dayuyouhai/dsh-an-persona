import type { DbHandle } from './db/connect.js';
import type { LifeDecisionStep } from '../core/life_triage.js';
export interface StepRow {
    id: string;
    at: string;
    activity: string;
    action: string;
    kind: string;
    ref: string;
    result: string;
    place?: string;
    case_ref?: string;
    decision?: string;
    from_state?: string;
    to_state?: string;
    note?: string;
    next_review_at?: string;
}
export interface WorldStepRow {
    at: string;
    place?: string;
    activity?: string;
    kind?: string;
    action?: string;
}
export declare function rowStep(row: StepRow): LifeDecisionStep;
export declare function trailOf(db: DbHandle['db'] | undefined, from: string, to: string, limit?: number): LifeDecisionStep[];
export declare function stepsOnOf(db: DbHandle['db'] | undefined, date: string, limit?: number): LifeDecisionStep[];
export declare function recentStepsOf(db: DbHandle['db'] | undefined, limit?: number): LifeDecisionStep[];
export declare function worldStepsOf(db: DbHandle['db'] | undefined, limit?: number): WorldStepRow[];
export declare function lastWorldStepOf(db: DbHandle['db'] | undefined): WorldStepRow | undefined;
