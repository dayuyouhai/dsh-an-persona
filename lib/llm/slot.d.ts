import type { InferLane } from './purposes.js';
export type InferUnavailableReason = 'queue-full';
export declare class InferUnavailableError extends Error {
    readonly reason: InferUnavailableReason;
    constructor(reason: InferUnavailableReason, message: string);
}
export interface SlotRequest {
    key: string;
    capacity: number;
    lane: InferLane;
    front?: boolean;
}
export interface SlotHold {
    release(): void;
    signal: AbortSignal;
    preempted(): boolean;
}
export interface SlotSnapshot {
    key: string;
    capacity: number;
    active: number;
    activeLanes: {
        foreground: number;
        background: number;
    };
    queued: {
        foreground: number;
        background: number;
    };
    preemptions: number;
}
export interface ModelSlot {
    enter(request: SlotRequest, signal?: AbortSignal): Promise<SlotHold>;
    snapshot(): SlotSnapshot[];
}
export declare function createModelSlot(options?: {
    maxQueuedBackground?: number;
}): ModelSlot;
export declare function composeSignal(a: AbortSignal | undefined, b: AbortSignal | undefined): AbortSignal | undefined;
