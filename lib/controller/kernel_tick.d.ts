export interface KernelTickDeps {
    wake: () => Promise<void>;
    wakeIntervalMs?: number;
    now?: () => number;
}
export interface KernelTick {
    onTick(payload: Record<string, unknown>): void;
}
export declare function createKernelTick(deps: KernelTickDeps): KernelTick;
