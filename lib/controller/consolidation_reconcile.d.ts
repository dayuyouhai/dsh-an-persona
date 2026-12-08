import type { InferPort } from '../llm/gateway.js';
import type { JudgmentItem } from '../memory/people_judgments.js';
export type { JudgmentItem };
export interface MergePlan {
    keepId: string;
    mergeIds: string[];
    why: string;
}
interface SameGroup {
    ids: number[];
    why: string;
}
export declare const RECONCILE_SYSTEM: string;
export declare function reconcileUser(items: JudgmentItem[]): string;
export declare function parseSameGroups(raw: string, size: number): SameGroup[];
export declare function planMerges(groups: SameGroup[], items: JudgmentItem[]): MergePlan[];
export interface ReconcileDeps {
    infer: InferPort;
    items: JudgmentItem[];
}
export interface ReconcileOutcome {
    plans: MergePlan[];
    raw?: string;
    reason?: string;
}
export declare function reconcileJudgments(deps: ReconcileDeps): Promise<ReconcileOutcome>;
