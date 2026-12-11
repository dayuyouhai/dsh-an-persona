import type { GatingDecision } from '../behavior/gating.js';
import type { FsmState } from '../behavior/fsm.js';
import type { PipelineDeps, PipelineResult } from './pipeline_types.js';
import type { TraceDraft, TraceTrigger } from '../tracing/tracer.js';
import type { ExecutionPlan } from '../behavior/executor.js';
export interface ReplyGateArgs {
    deps: PipelineDeps;
    text: string;
    trigger: TraceTrigger;
    gating: GatingDecision;
    fsm: FsmState;
    waking: boolean;
    mentions: boolean;
    draft: TraceDraft;
    silentPlan: ExecutionPlan;
    finish: (draft: TraceDraft, result: PipelineResult) => PipelineResult;
}
export declare function gateReply(args: ReplyGateArgs): PipelineResult | undefined;
