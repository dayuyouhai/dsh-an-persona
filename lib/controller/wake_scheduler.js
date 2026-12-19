export function toDebugEntry(entry) {
    if (entry.kind === 'skip')
        return undefined;
    return {
        at: entry.at,
        kind: 'wake',
        trigger: entry.kind,
        ...(entry.reason === undefined ? {} : { reason: entry.reason }),
        ...(entry.quietMs === undefined ? {} : { ms: Math.round(entry.quietMs / 60_000) }),
    };
}
export function createWakeScheduler(deps) {
    const now = deps.now ?? (() => Date.now());
    let running;
    const runExclusive = (task) => {
        const previous = running;
        const start = previous === undefined ? Promise.resolve() : previous.catch(() => undefined);
        const result = start.then(task);
        const tail = result.then(() => undefined, () => undefined);
        running = tail;
        void tail.then(() => {
            if (running === tail)
                running = undefined;
        });
        return result;
    };
    let checks = 0;
    let runs = 0;
    let failures = 0;
    let consecutiveFailures = 0;
    let lastCheckAt = null;
    let lastRunAt = null;
    let lastSkip = null;
    let failureTalkAt;
    const trace = (entry) => {
        try {
            deps.onTrace?.(entry);
        }
        catch {
        }
    };
    const skip = (reason, quietMs) => {
        lastSkip = reason;
        trace({
            at: new Date(now()).toISOString(),
            kind: 'skip',
            reason,
            ...(quietMs === undefined ? {} : { quietMs }),
        });
    };
    const check = async () => {
        checks += 1;
        lastCheckAt = new Date(now()).toISOString();
        if (!deps.enabled()) {
            skip('disabled');
            return;
        }
        const last = deps.lastTalkAt();
        if (consecutiveFailures > 0 && failureTalkAt !== last) {
            consecutiveFailures = 0;
            failureTalkAt = undefined;
        }
        const lastMs = last === undefined ? Number.NaN : Date.parse(last);
        const validLast = last !== undefined && Number.isFinite(lastMs);
        const quietMs = validLast ? Math.max(0, now() - lastMs) : undefined;
        const need = Math.max(0, deps.idleMinutes()) * 60_000;
        if (!deps.hasWork(last)) {
            skip('no-work');
            return;
        }
        if (quietMs !== undefined && quietMs < need) {
            skip('not-idle', quietMs);
            return;
        }
        if (consecutiveFailures > 0) {
            if (!deps.retry()) {
                skip('retry-off');
                return;
            }
            if (consecutiveFailures >= Math.max(0, deps.maxRetries())) {
                skip('retry-exhausted');
                return;
            }
        }
        try {
            await deps.run({ quietMs: quietMs ?? 0 });
            runs += 1;
            consecutiveFailures = 0;
            failureTalkAt = undefined;
            lastRunAt = new Date(now()).toISOString();
            trace({ at: lastRunAt, kind: 'run', quietMs: quietMs ?? 0 });
        }
        catch (error) {
            failures += 1;
            consecutiveFailures += 1;
            failureTalkAt = last;
            trace({
                at: new Date(now()).toISOString(),
                kind: 'error',
                reason: error instanceof Error ? error.message : String(error),
            });
        }
    };
    const remind = async (signal) => {
        if (signal?.aborted === true)
            return 'skipped';
        if (!deps.enabled()) {
            skip('disabled');
            return 'skipped';
        }
        try {
            await deps.run({ quietMs: 0, kind: 'remind' });
            runs += 1;
            consecutiveFailures = 0;
            failureTalkAt = undefined;
            lastRunAt = new Date(now()).toISOString();
            trace({ at: lastRunAt, kind: 'run', quietMs: 0 });
            return 'ran';
        }
        catch (error) {
            failures += 1;
            consecutiveFailures += 1;
            failureTalkAt = deps.lastTalkAt();
            trace({
                at: new Date(now()).toISOString(),
                kind: 'error',
                reason: error instanceof Error ? error.message : String(error),
            });
            throw error;
        }
    };
    return {
        tick: async () => {
            if (running !== undefined) {
                skip('busy');
                return;
            }
            await runExclusive(check);
        },
        stats: () => ({ checks, runs, failures, consecutiveFailures, lastCheckAt, lastRunAt, lastSkip }),
        poke(signal) {
            if (signal?.aborted === true)
                return Promise.reject(signal.reason ?? new Error('aborted'));
            const task = runExclusive(() => remind(signal));
            if (signal === undefined)
                return task;
            return new Promise((resolve, reject) => {
                let settled = false;
                const onAbort = () => {
                    if (settled)
                        return;
                    settled = true;
                    reject(signal.reason ?? new Error('aborted'));
                };
                signal.addEventListener('abort', onAbort, { once: true });
                task.then((value) => {
                    if (settled)
                        return;
                    settled = true;
                    signal.removeEventListener('abort', onAbort);
                    resolve(value);
                }, (error) => {
                    if (settled)
                        return;
                    settled = true;
                    signal.removeEventListener('abort', onAbort);
                    reject(error);
                });
            });
        },
    };
}
