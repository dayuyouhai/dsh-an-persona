export function createKernelTick(deps) {
    const now = deps.now ?? (() => Date.now());
    const interval = Math.max(1, deps.wakeIntervalMs ?? 60_000);
    let lastWakeAt = 0;
    return {
        onTick(payload) {
            if (payload['id'] !== undefined)
                return;
            const at = now();
            if (at - lastWakeAt < interval)
                return;
            lastWakeAt = at;
            void deps.wake();
        },
    };
}
