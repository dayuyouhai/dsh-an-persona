export type LifePlanStatus = 'planned' | 'doing' | 'done' | 'dropped';
export type LifePlanPhase = 'future' | 'window' | 'missed' | 'open' | 'doing' | 'done' | 'dropped';
export type LifePlanSource = 'chat' | 'wake' | 'panel';
export interface LifePlan {
    id: string;
    text: string;
    status: LifePlanStatus;
    startAt?: string;
    endAt?: string;
    createdAt: string;
    startedAt?: string;
    endedAt?: string;
    source?: LifePlanSource;
}
export interface LifePlanOp {
    op: 'add' | 'start' | 'done' | 'drop';
    id?: string;
    text?: string;
    status?: 'planned' | 'doing';
    startAt?: string;
    endAt?: string;
}
export interface LifePlanView extends LifePlan {
    phase: LifePlanPhase;
    closedAt?: string;
    overdue?: boolean;
}
export interface PlanApplyReport {
    applied: LifePlanOp[];
    dropped: Array<{
        op: LifePlanOp;
        reason: string;
    }>;
    plans: LifePlan[];
}
export declare const PLAN_OPEN_LIMIT = 8;
export declare const PLAN_CLOSED_KEEP = 20;
export declare const PLAN_CLOSED_VISIBLE_MS: number;
export declare const PLAN_TEXT_MAX = 80;
export declare const PLAN_PROMPT_MAX = 4;
export type PlanTime = {
    kind: 'none';
} | {
    kind: 'date' | 'iso';
    at: number;
} | {
    kind: 'bad';
};
export declare function parsePlanTime(raw: unknown, edge: 'start' | 'end'): PlanTime;
export declare function emptyLifePlans(): LifePlan[];
export declare function normalizeLifePlans(raw: unknown): LifePlan[];
export declare function applyPlanOps(plans: LifePlan[], ops: LifePlanOp[], atMs: number): PlanApplyReport;
export declare function viewLifePlans(plans: LifePlan[], nowMs: number): LifePlanView[];
export declare function planWhenText(plan: LifePlanView | LifePlan, nowMs: number): string;
export declare function renderPlanLines(plansOrViews: ReadonlyArray<LifePlan | LifePlanView>, nowMs: number): string[];
