import type { PipelineWiringDeps } from './pipeline_wiring.js';
import type { TurnGate, TurnResult } from './turn_gate.js';
import type { Pipeline, PipelineResult } from './pipeline_types.js';
import type { PromptAttachment } from '../core/attachment.js';
import type { StoredFile } from '../memory/attachment_files.js';
export interface Lane {
    scope: string;
    gate: TurnGate;
    pipeline: Pipeline;
    feed(input: LaneFeedInput, hooks?: {
        onMessage?: (text: string, index: number) => void;
    }): Promise<TurnResult>;
}
export interface LaneFeedInput {
    text: string;
    mentions: boolean;
    attachments?: PromptAttachment[];
    files?: StoredFile[];
    from?: string;
    record?: () => void;
    deferCommit?: boolean;
}
export interface LaneOptions {
    mergeWindowMs: number | (() => number);
    typingMaxHoldMs: number;
}
export declare function laneOptions(scope: string, platformMergeWindowMs?: number | (() => number)): LaneOptions;
export declare function createLane(scope: string, deps: PipelineWiringDeps, options?: LaneOptions): Lane;
export declare function toLaneReply(result: PipelineResult & {
    skipped?: boolean;
}): {
    planKind: string;
    segments: string[];
    reason?: string;
    gatingRule: string;
    skipped?: boolean;
};
