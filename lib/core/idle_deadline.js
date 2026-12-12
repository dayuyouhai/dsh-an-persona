import { systemTimer } from './clock.js';
export const DEFAULT_IDLE_TIMEOUT_MS = 90_000;
export const DEFAULT_MAX_WAIT_MS = 600_000;
export const DEFAULT_THINKING_BUDGET_MS = 120_000;
export function createIdleDeadline(idleMs = DEFAULT_IDLE_TIMEOUT_MS, maxMs = DEFAULT_MAX_WAIT_MS, thinkingMs = DEFAULT_THINKING_BUDGET_MS) {
    const controller = new AbortController();
    let reason;
    let idleTimer;
    let thinkTimer;
    const fire = (why) => {
        if (reason !== undefined)
            return;
        reason = why;
        controller.abort();
    };
    const clearThink = () => {
        thinkTimer?.();
        thinkTimer = undefined;
    };
    const armIdle = () => {
        idleTimer?.();
        idleTimer = systemTimer.timeout(() => fire('idle'), idleMs);
    };
    const maxTimer = systemTimer.timeout(() => fire('max'), maxMs);
    thinkTimer = thinkingMs > 0 ? systemTimer.timeout(() => fire('think'), thinkingMs) : undefined;
    armIdle();
    return {
        signal: controller.signal,
        touch() {
            clearThink();
            armIdle();
        },
        noteText: clearThink,
        dispose() {
            idleTimer?.();
            clearThink();
            maxTimer();
        },
        reason: () => reason,
    };
}
