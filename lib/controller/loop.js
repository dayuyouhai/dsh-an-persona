import { EVENTS } from '../core/events.js';
import { systemClock, systemTimer } from '../core/clock.js';
const HOST_TIMER_NAMES = ['std:timer', 'timer'];
export function getTimer(ctx) {
    for (const name of HOST_TIMER_NAMES) {
        const injected = ctx.get(name);
        if (typeof injected !== 'object' || injected === null)
            continue;
        const candidate = injected;
        if (typeof candidate.interval === 'function' && typeof candidate.timeout === 'function') {
            return candidate;
        }
    }
    return undefined;
}
export function startLoop(ctx, tracer, bus, options) {
    let via = 'stopped';
    let dispose;
    let ticks = 0;
    let lastAt = null;
    const tick = (trigger = 'heartbeat', sessionId) => {
        ticks += 1;
        lastAt = new Date(systemClock.now()).toISOString();
        bus.emit(EVENTS.loopTicked, { trigger });
        if (options.traceHeartbeat !== true)
            return undefined;
        const draft = tracer.begin(trigger, sessionId);
        try {
            draft.gating = { passed: false, rule: 'heartbeat', reason: 'no-message-source' };
            draft.action = { kind: 'silent' };
        }
        catch (error) {
            draft.error = {
                where: 'controller/loop',
                message: error instanceof Error ? error.message : String(error),
            };
        }
        const record = tracer.commit(draft);
        return record?.id;
    };
    const hostTimer = getTimer(ctx);
    const timer = hostTimer ?? systemTimer;
    const disposeTimer = timer.interval(() => {
        tick();
    }, options.heartbeatMs);
    dispose = disposeTimer;
    via = hostTimer === undefined ? 'fallback' : 'timer';
    if (hostTimer === undefined) {
        ctx.effect?.(() => disposeTimer, 'dsh-an-persona: loop');
    }
    return {
        get running() {
            return via !== 'stopped';
        },
        get via() {
            return via;
        },
        tick,
        stats: () => ({ ticks, lastAt }),
        stop() {
            if (via === 'stopped')
                return;
            dispose?.();
            dispose = undefined;
            via = 'stopped';
        },
    };
}
