import type { ExecutionPlan } from '../behavior/executor.js';
import type { GuardVerdict, PlannedAction } from '../behavior/guards/base.js';
import type { FeedInput, PipelineDeps } from './pipeline_types.js';
export interface MomentFactCheck {
    plan: ExecutionPlan;
    action: PlannedAction;
    rejection?: GuardVerdict;
}
export declare function applyMomentFactGate(input: {
    plan: ExecutionPlan;
    action: PlannedAction;
    momentSource: string | undefined;
    feed: FeedInput;
    gate: PipelineDeps['factGate'];
}): Promise<MomentFactCheck>;
