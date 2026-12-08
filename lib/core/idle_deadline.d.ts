export declare const DEFAULT_IDLE_TIMEOUT_MS = 90000;
export declare const DEFAULT_MAX_WAIT_MS = 600000;
export declare const DEFAULT_THINKING_BUDGET_MS = 120000;
export interface IdleDeadline {
    readonly signal: AbortSignal;
    touch(): void;
    noteText(): void;
    dispose(): void;
    reason(): 'idle' | 'max' | 'think' | undefined;
}
export declare function createIdleDeadline(idleMs?: number, maxMs?: number, thinkingMs?: number): IdleDeadline;
