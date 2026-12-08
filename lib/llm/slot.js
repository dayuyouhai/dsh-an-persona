import { throwIfAborted } from '../core/run_signal.js';
export class InferUnavailableError extends Error {
    reason;
    constructor(reason, message) {
        super(message);
        this.name = 'InferUnavailableError';
        this.reason = reason;
    }
}
export function createModelSlot(options = {}) {
    const waitMs = options.waitMs ?? 2000;
    let holder;
    let idle;
    const release = (held) => {
        if (holder !== held)
            return;
        held.count -= 1;
        if (held.count > 0)
            return;
        holder = undefined;
        const wake = idle;
        idle = undefined;
        wake?.();
    };
    return {
        current: () => holder?.lane,
        busy: () => holder !== undefined,
        async enter(lane, signal) {
            throwIfAborted(signal);
            if (holder !== undefined && holder.lane === lane && lane === 'foreground') {
                holder.count += 1;
                const held = holder;
                return { release: () => release(held), ...(held.controller === undefined ? {} : { signal: held.controller.signal }) };
            }
            if (lane === 'background') {
                if (holder !== undefined) {
                    throw new InferUnavailableError(holder.lane === 'foreground' ? 'foreground' : 'busy', holder.lane === 'foreground' ? '前台一轮正在进行，后台让路' : '已有一个后台推理在跑');
                }
            }
            else if (holder !== undefined) {
                holder.controller?.abort();
                if (holder !== undefined) {
                    let wake;
                    const released = new Promise((resolve) => { wake = resolve; });
                    idle = () => { wake?.(); };
                    let timer;
                    const deadline = new Promise((resolve) => { timer = setTimeout(resolve, waitMs); });
                    const aborted = signal === undefined
                        ? undefined
                        : new Promise((resolve) => {
                            if (signal.aborted) {
                                resolve();
                                return;
                            }
                            signal.addEventListener('abort', () => resolve(), { once: true });
                        });
                    try {
                        await Promise.race([
                            released,
                            deadline,
                            ...(aborted === undefined ? [] : [aborted]),
                        ]);
                    }
                    finally {
                        idle = undefined;
                        if (timer !== undefined)
                            clearTimeout(timer);
                    }
                    throwIfAborted(signal);
                }
                if (holder !== undefined) {
                    throw new InferUnavailableError('busy', '后台推理没有在等待窗口内让出模型槽');
                }
            }
            const controller = lane === 'background' ? new AbortController() : undefined;
            const held = { lane, count: 1, ...(controller === undefined ? {} : { controller }) };
            holder = held;
            return { release: () => release(held), ...(controller === undefined ? {} : { signal: controller.signal }) };
        },
    };
}
export function composeSignal(a, b) {
    if (a === undefined)
        return b;
    if (b === undefined)
        return a;
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (a.aborted || b.aborted) {
        controller.abort();
        return controller.signal;
    }
    a.addEventListener('abort', abort, { once: true });
    b.addEventListener('abort', abort, { once: true });
    return controller.signal;
}
