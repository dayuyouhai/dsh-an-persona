export interface ModelSelectionLike {
    provider?: string;
    model?: string;
    local?: boolean;
}
export declare const LOCAL_IDLE_TIMEOUT_MS: number;
export declare const REMOTE_IDLE_TIMEOUT_MS = 20000;
export declare function isLocalModel(selection: ModelSelectionLike): boolean;
export declare function idleTimeoutForModel(selection: ModelSelectionLike, localIdleTimeoutMs?: number): number;
export declare const QUICK_THINKING_BUDGET_MS = 30000;
export declare function thinkingBudgetForModel(selection: ModelSelectionLike, quick: boolean): number;
