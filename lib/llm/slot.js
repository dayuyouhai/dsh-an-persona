import { MAX_QUEUED_BACKGROUND } from './concurrency.js';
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
    const maxQueuedBackground = Math.max(1, Math.floor(options.maxQueuedBackground ?? MAX_QUEUED_BACKGROUND));
    const buckets = new Map();
    const bucketOf = (request) => {
        const existing = buckets.get(request.key);
        if (existing !== undefined)
            return existing;
        const bucket = {
            key: request.key,
            capacity: Math.max(1, Math.floor(request.capacity)),
            holders: new Set(),
            foreground: [],
            background: [],
            preemptions: 0,
        };
        buckets.set(request.key, bucket);
        return bucket;
    };
    const grant = (bucket, lane) => {
        const holder = {
            bucket,
            lane,
            controller: new AbortController(),
            preempted: false,
            released: false,
        };
        bucket.holders.add(holder);
        return {
            release: () => release(holder),
            signal: holder.controller.signal,
            preempted: () => holder.preempted,
        };
    };
    const drain = (bucket) => {
        while (bucket.holders.size < bucket.capacity) {
            const waiter = bucket.foreground.shift() ?? bucket.background.shift();
            if (waiter === undefined)
                return;
            if (waiter.done)
                continue;
            waiter.done = true;
            waiter.cleanup();
            waiter.resolve(grant(bucket, waiter.lane));
        }
    };
    const release = (holder) => {
        if (holder.released)
            return;
        holder.released = true;
        holder.bucket.holders.delete(holder);
        drain(holder.bucket);
    };
    const removeWaiter = (waiter) => {
        const queue = waiter.lane === 'foreground' ? waiter.bucket.foreground : waiter.bucket.background;
        const index = queue.indexOf(waiter);
        if (index >= 0)
            queue.splice(index, 1);
    };
    const snapshot = () => [...buckets.values()].map((bucket) => {
        let foreground = 0;
        let background = 0;
        for (const holder of bucket.holders) {
            if (holder.lane === 'foreground')
                foreground += 1;
            else
                background += 1;
        }
        return {
            key: bucket.key,
            capacity: bucket.capacity,
            active: bucket.holders.size,
            activeLanes: { foreground, background },
            queued: { foreground: bucket.foreground.length, background: bucket.background.length },
            preemptions: bucket.preemptions,
        };
    });
    return {
        snapshot,
        async enter(request, signal) {
            throwIfAborted(signal);
            const bucket = bucketOf(request);
            if (bucket.holders.size < bucket.capacity && bucket.foreground.length === 0 && bucket.background.length === 0) {
                return grant(bucket, request.lane);
            }
            if (request.lane === 'foreground' && bucket.capacity === 1) {
                for (const holder of bucket.holders) {
                    if (holder.lane !== 'background' || holder.preempted)
                        continue;
                    holder.preempted = true;
                    bucket.preemptions += 1;
                    holder.controller.abort();
                }
            }
            if (request.lane === 'background' && request.front !== true && bucket.background.length >= maxQueuedBackground) {
                throw new InferUnavailableError('queue-full', '模型后台等待队列已满');
            }
            return await new Promise((resolve, reject) => {
                const waiter = {
                    bucket,
                    lane: request.lane,
                    resolve,
                    reject,
                    ...(signal === undefined ? {} : { signal }),
                    cleanup: () => { },
                    done: false,
                };
                const onAbort = () => {
                    if (waiter.done)
                        return;
                    waiter.done = true;
                    waiter.cleanup();
                    removeWaiter(waiter);
                    reject(signal?.reason ?? new Error('aborted'));
                };
                waiter.cleanup = () => {
                    signal?.removeEventListener('abort', onAbort);
                };
                if (signal !== undefined)
                    signal.addEventListener('abort', onAbort, { once: true });
                if (request.lane === 'foreground')
                    bucket.foreground.push(waiter);
                else if (request.front === true)
                    bucket.background.unshift(waiter);
                else
                    bucket.background.push(waiter);
            });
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
