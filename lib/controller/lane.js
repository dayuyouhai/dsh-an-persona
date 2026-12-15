import { createPipelineWiring } from './pipeline_wiring.js';
import { createTurnGate, DOCK_MERGE_WINDOW_MS, DOCK_TYPING_MAX_HOLD_MS } from './turn_gate.js';
import { OWNER_SCOPE, isDirectScope } from '../core/scope.js';
export function laneOptions(scope, platformMergeWindowMs = 0) {
    if (scope === OWNER_SCOPE) {
        return { mergeWindowMs: DOCK_MERGE_WINDOW_MS, typingMaxHoldMs: DOCK_TYPING_MAX_HOLD_MS };
    }
    if (!isDirectScope(scope))
        return { mergeWindowMs: 0, typingMaxHoldMs: 0 };
    return { mergeWindowMs: platformMergeWindowMs, typingMaxHoldMs: 0 };
}
export function createLane(scope, deps, options = laneOptions(scope)) {
    const pipeline = createPipelineWiring(deps);
    const gate = createTurnGate(async (input, hooks) => pipeline.feed({
        text: input.text,
        mentions: input.mentions,
        ...(input.attachments === undefined ? {} : { attachments: input.attachments }),
        ...(input.files === undefined ? {} : { files: input.files }),
        ...(input.from === undefined ? {} : { from: input.from }),
        ...(input.record === undefined ? {} : { record: input.record }),
        ...(input.deferCommit === true ? { deferCommit: true } : {}),
        trigger: 'message',
    }, hooks), options);
    return {
        scope,
        gate,
        pipeline,
        feed: (input, hooks) => gate.feed(input, hooks),
    };
}
export function toLaneReply(result) {
    return {
        planKind: result.plan.kind,
        segments: result.plan.segments,
        ...(result.plan.reason === undefined ? {} : { reason: result.plan.reason }),
        gatingRule: result.gatingRule,
        ...(result.skipped === true ? { skipped: true } : {}),
    };
}
