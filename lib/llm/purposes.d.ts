import type { LlmPurpose } from './guard.js';
export type InferPurposeId = 'chat' | 'triage' | 'consolidate' | 'reconcile' | 'diary' | 'day' | 'mind_evolve' | 'learn' | 'learn_plan' | 'learn_pick' | 'tic' | 'upkeep' | 'search' | 'caption' | 'repair';
export type InferKind = 'reason' | 'transform';
export type InferLane = 'foreground' | 'background';
export type InferModelRole = 'chat' | 'brain' | 'search' | 'vision';
export type InferTimeout = 'chat' | 'brain' | 'quick';
export interface InferPurpose {
    id: InferPurposeId;
    name: string;
    kind: InferKind;
    lane: InferLane;
    model: InferModelRole;
    timeout: InferTimeout;
    known: boolean;
    now: boolean;
    guard: LlmPurpose;
    whyNone?: string;
}
export declare const INFER_PURPOSES: Record<InferPurposeId, InferPurpose>;
export declare function purposeOf(id: InferPurposeId): InferPurpose;
export declare const INFER_PURPOSE_IDS: readonly InferPurposeId[];
