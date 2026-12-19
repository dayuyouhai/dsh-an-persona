import type { Ledger } from '../memory/db/ledger.js';
import type { LifeFrame, LifePatch, LifeStateView } from '../core/life_state.js';
import type { LifePlanOp, PlanApplyReport } from '../core/life_plan.js';
import { type LifeStateStore } from '../memory/life_state_store.js';
export interface LifeStateApplyContext {
    userText: string;
    finalSegments: string[];
    planKind: string;
    at?: number;
    worldRecord?: string;
}
export interface LifeStateApplyReport {
    applied: LifePatch[];
    dropped: Array<{
        patch: LifePatch;
        reason: string;
    }>;
    problems: string[];
}
export interface LifeStateRuntime {
    read(): LifeFrame | undefined;
    view(nowMs?: number): LifeStateView;
    promptLines(nowMs?: number): string[];
    apply(patches: LifePatch[], context: LifeStateApplyContext): LifeStateApplyReport;
    applyPlans(ops: LifePlanOp[], atMs?: number): PlanApplyReport;
    problems(): string[];
}
export interface LifeStateRuntimeDeps {
    ledger: Ledger;
    now?: () => number;
    store?: LifeStateStore;
}
export declare function createLifeStateRuntime(deps: LifeStateRuntimeDeps): LifeStateRuntime;
