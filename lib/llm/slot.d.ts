import type { InferLane } from './purposes.js';
export declare class InferUnavailableError extends Error {
    readonly reason: 'foreground' | 'busy';
    constructor(reason: 'foreground' | 'busy', message: string);
}
export interface SlotHold {
    release(): void;
    signal?: AbortSignal;
}
export interface ModelSlot {
    enter(lane: InferLane, signal?: AbortSignal): Promise<SlotHold>;
    current(): InferLane | undefined;
    busy(): boolean;
}
export declare function createModelSlot(options?: {
    waitMs?: number;
}): ModelSlot;
export declare function composeSignal(a: AbortSignal | undefined, b: AbortSignal | undefined): AbortSignal | undefined;
