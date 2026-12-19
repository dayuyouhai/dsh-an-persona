import { withRunSignal } from '../../core/run_signal.js';
import { createMemoryJobStateStore } from './state.js';
const DEFAULT_TICK = 60_000;
const DEFAULT_RETRY = 60_000;
const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_TIMEOUT = 5 * 60_000;
const DEFAULT_MAX_PARALLEL = 4;
const MAX_RETRY = 30 * 60_000;
const REVIVE_MS = 24 * 60 * 60_000;
const messageOf = (error) => (error instanceof Error ? error.message : String(error));
export function createScheduleKernel(deps) {
    const now = () => deps.clock.now();
    const tickMs = Math.max(1, deps.tickMs ?? DEFAULT_TICK);
    const retryMs = Math.max(1, deps.retryMs ?? DEFAULT_RETRY);
    const maxAttempts = Math.max(1, deps.maxAttempts ?? DEFAULT_MAX_ATTEMPTS);
    const timeoutMs = Math.max(1, deps.timeoutMs ?? DEFAULT_TIMEOUT);
    const maxParallel = Math.max(1, deps.maxParallel ?? DEFAULT_MAX_PARALLEL);
    const functions = deps.functions;
    const jobById = new Map(functions.map((job) => [job.id, job]));
    const state = deps.state ?? createMemoryJobStateStore();
    const startedAt = now();
    const lastRun = new Map();
    const running = new Set();
    const problems = {};
    let rows = new Map();
    let stopTimer;
    let nextAt = -1;
    let stopped = true;
    let stopping = false;
    const activeControllers = new Map();
    let runs = 0;
    let failures = 0;
    let lastId;
    let lastAt;
    const trace = (entry) => {
        try {
            deps.onTrace?.(entry);
        }
        catch {
        }
    };
    const stateDo = (label, work) => {
        try {
            work();
        }
        catch (error) {
            problems['job-state'] = `${label}: ${messageOf(error)}`;
        }
    };
    const load = () => {
        try {
            rows = state.all();
        }
        catch (error) {
            problems['job-state'] = `load: ${messageOf(error)}`;
            rows = new Map();
        }
    };
    const rowOf = (id) => rows.get(id) ?? { id, status: 'idle', attempts: 0 };
    const put = (row) => { rows.set(row.id, row); };
    const enabled = (id) => deps.enabled === undefined || deps.enabled(id);
    const revivedAttemptsOf = (job) => Math.max(1, Math.max(1, job.maxAttempts ?? maxAttempts) - 2);
    const reviveAtOf = (row) => (row.lastFinishedAt ?? row.lastStartedAt ?? 0) + REVIVE_MS;
    const dueAtOf = (job) => {
        if (!enabled(job.id))
            return undefined;
        const row = rowOf(job.id);
        const reviveAt = row.status === 'dead' ? reviveAtOf(row) : 0;
        if (reviveAt > 0 && now() < reviveAt)
            return undefined;
        try {
            const base = job.when !== undefined
                ? job.when()
                : job.everyMs === undefined
                    ? undefined
                    : (lastRun.get(job.id) ?? startedAt) + job.everyMs;
            if (base === undefined)
                return undefined;
            if (reviveAt > 0)
                return Math.max(base, reviveAt);
            return row.nextRetryAt === undefined ? base : Math.max(base, row.nextRetryAt);
        }
        catch (error) {
            problems[job.id] = `when: ${messageOf(error)}`;
            return undefined;
        }
    };
    const readyOf = (job) => {
        if (job.ready === undefined)
            return true;
        try {
            return job.ready();
        }
        catch (error) {
            problems[job.id] = `ready: ${messageOf(error)}`;
            return false;
        }
    };
    const nextOf = () => {
        const nowMs = now();
        const precedes = (a, b) => {
            const aDue = a.at <= nowMs;
            const bDue = b.at <= nowMs;
            if (aDue !== bDue)
                return aDue;
            const aHard = a.job.hard === true;
            const bHard = b.job.hard === true;
            if (aDue) {
                if (aHard !== bHard)
                    return aHard;
                if (a.at !== b.at)
                    return a.at < b.at;
            }
            else {
                if (a.at !== b.at)
                    return a.at < b.at;
                if (aHard !== bHard)
                    return aHard;
            }
            return (a.job.priority ?? 0) > (b.job.priority ?? 0);
        };
        let best;
        for (const job of functions) {
            if (running.has(job.id))
                continue;
            if (!readyOf(job))
                continue;
            const at = dueAtOf(job);
            if (at === undefined)
                continue;
            if (best === undefined || precedes({ job, at }, best))
                best = { job, at };
        }
        return best;
    };
    const schedule = (delay) => {
        if (stopped)
            return;
        stopTimer?.();
        const wait = Math.max(1, Math.round(delay));
        nextAt = now() + wait;
        stopTimer = deps.timer.timeout(() => {
            stopTimer = undefined;
            nextAt = -1;
            void tick();
        }, wait);
    };
    const canLaunch = (job) => {
        if (running.size >= maxParallel)
            return false;
        if (running.size === 0)
            return true;
        if (job.parallel !== true)
            return false;
        for (const id of running) {
            const other = jobById.get(id);
            if (other === undefined || other.parallel !== true)
                return false;
        }
        return true;
    };
    function replan() {
        if (stopped)
            return;
        const nowMs = now();
        let delay = tickMs;
        const next = nextOf();
        if (next !== undefined) {
            const wait = next.at - nowMs;
            if (wait > 0)
                delay = Math.min(wait, tickMs);
            else if (canLaunch(next.job))
                delay = 1;
        }
        schedule(delay);
    }
    const retryDelay = (job, attempts) => {
        const base = Math.max(1, job.retryMs ?? retryMs);
        const factor = 2 ** Math.max(0, attempts - 1);
        return Math.min(base * factor, MAX_RETRY);
    };
    const onDone = (job) => {
        const at = now();
        const row = rowOf(job.id);
        stateDo('complete', () => state.complete(job.id, at));
        put({
            ...row,
            status: 'idle',
            attempts: 0,
            lastFinishedAt: at,
            nextRetryAt: undefined,
            lastError: undefined,
            runningSince: undefined,
        });
        lastRun.set(job.id, at);
        delete problems[job.id];
        runs += 1;
        lastId = job.id;
        lastAt = new Date(at).toISOString();
        trace({ at: lastAt, id: job.id, kind: 'run', ms: at - (row.lastStartedAt ?? at) });
    };
    const onSkip = (job) => {
        const at = now();
        const row = rowOf(job.id);
        const next = at + Math.max(1, job.retryMs ?? retryMs);
        stateDo('skip', () => state.skip(job.id, at, next));
        put({
            ...row,
            status: 'retry',
            lastFinishedAt: at,
            nextRetryAt: next,
            lastError: undefined,
            runningSince: undefined,
        });
        lastRun.set(job.id, at);
        delete problems[job.id];
        lastId = job.id;
        lastAt = new Date(at).toISOString();
        trace({ at: lastAt, id: job.id, kind: 'skip', reason: 'job-skipped' });
    };
    const onFailure = (job, reason, forceDead = false) => {
        const at = now();
        const row = rowOf(job.id);
        const attempts = row.attempts + 1;
        const max = Math.max(1, job.maxAttempts ?? maxAttempts);
        const dead = forceDead || attempts >= max;
        const next = dead ? undefined : at + retryDelay(job, attempts);
        stateDo('fail', () => state.fail(job.id, at, reason, next, dead));
        put({
            ...row,
            status: dead ? 'dead' : 'retry',
            attempts,
            lastFinishedAt: at,
            lastError: reason,
            nextRetryAt: next,
            runningSince: undefined,
        });
        failures += 1;
        problems[job.id] = reason;
        trace({
            at: new Date(at).toISOString(),
            id: job.id,
            kind: 'error',
            reason: `${reason}${dead ? ' (dead)' : ''}`,
            ms: at - (row.lastStartedAt ?? at),
        });
    };
    async function execute(job) {
        if (running.has(job.id))
            return { ok: false, id: job.id, reason: 'running' };
        const started = now();
        const before = rowOf(job.id);
        if (before.status === 'dead') {
            const revived = revivedAttemptsOf(job);
            stateDo('revive', () => state.revive(job.id, started, revived));
            put({ ...before, status: 'retry', attempts: revived, nextRetryAt: undefined, lastError: undefined });
        }
        running.add(job.id);
        stateDo('begin', () => state.begin(job.id, started));
        put({
            ...rowOf(job.id),
            status: 'running',
            lastStartedAt: started,
            runningSince: started,
            nextRetryAt: undefined,
            lastError: undefined,
        });
        let timedOut = false;
        const controller = new AbortController();
        activeControllers.set(job.id, controller);
        let clearTimeout;
        const timeout = Math.max(1, job.timeoutMs ?? timeoutMs);
        const timeoutPromise = new Promise((resolve) => {
            clearTimeout = deps.timer.timeout(() => {
                timedOut = true;
                controller.abort();
                resolve('timeout');
            }, timeout);
        });
        const runPromise = Promise.resolve().then(() => withRunSignal(controller.signal, () => job.run(controller.signal)));
        runPromise.finally(() => {
            running.delete(job.id);
            if (activeControllers.get(job.id) === controller)
                activeControllers.delete(job.id);
            replan();
        }).catch(() => { });
        let onAbort;
        const abortPromise = new Promise((resolve) => {
            onAbort = () => resolve('aborted');
            controller.signal.addEventListener('abort', onAbort, { once: true });
        });
        try {
            const result = await Promise.race([runPromise, timeoutPromise, abortPromise]);
            if (stopping)
                return { ok: false, id: job.id, reason: 'stopped' };
            if (result === 'timeout' || timedOut) {
                onFailure(job, `timeout:${timeout}ms`, true);
                return { ok: false, id: job.id, reason: 'timeout' };
            }
            if (result === 'aborted')
                return { ok: false, id: job.id, reason: 'stopped' };
            if (result === 'skipped') {
                onSkip(job);
                return { ok: true, id: job.id, outcome: 'skipped' };
            }
            if (result === 'retry') {
                onFailure(job, 'job-requested-retry');
                return { ok: false, id: job.id, reason: 'retry' };
            }
            onDone(job);
            return { ok: true, id: job.id, outcome: 'done' };
        }
        catch (error) {
            if (stopping)
                return { ok: false, id: job.id, reason: 'stopped' };
            if (timedOut) {
                onFailure(job, `timeout:${timeout}ms`, true);
                return { ok: false, id: job.id, reason: 'timeout' };
            }
            const reason = messageOf(error);
            onFailure(job, reason);
            return { ok: false, id: job.id, reason };
        }
        finally {
            clearTimeout?.();
            if (onAbort !== undefined)
                controller.signal.removeEventListener('abort', onAbort);
        }
    }
    async function tick(opts = {}) {
        stopTimer?.();
        stopTimer = undefined;
        nextAt = -1;
        if (stopped)
            return;
        const launched = [];
        for (;;) {
            if (running.size >= maxParallel)
                break;
            const next = nextOf();
            if (next === undefined)
                break;
            if (next.at > now())
                break;
            if (!canLaunch(next.job))
                break;
            const task = execute(next.job);
            task.finally(() => { replan(); }).catch(() => { });
            launched.push(task);
        }
        if (opts.awaitAll === true && launched.length > 0) {
            await Promise.all(launched.map((task) => task.then(() => undefined, () => undefined)));
        }
        replan();
    }
    load();
    return {
        start() {
            if (!stopped)
                return;
            stopping = false;
            const at = now();
            stateDo('recover', () => state.recover(at));
            load();
            for (const job of functions) {
                const row = rows.get(job.id);
                if (row === undefined || row.status !== 'dead')
                    continue;
                stateDo('revive', () => state.revive(job.id, at, revivedAttemptsOf(job)));
                put({ ...row, status: 'retry', attempts: revivedAttemptsOf(job), nextRetryAt: undefined, lastError: undefined });
            }
            for (const [id, row] of rows) {
                if (row.status !== 'running')
                    continue;
                put({ ...row, id, status: 'retry', nextRetryAt: at, lastError: 'process-restarted', runningSince: undefined });
            }
            stopped = false;
            schedule(tickMs);
        },
        stop() {
            if (stopped)
                return;
            stopped = true;
            stopping = true;
            stopTimer?.();
            stopTimer = undefined;
            nextAt = -1;
            const ids = [...running];
            for (const controller of activeControllers.values())
                controller.abort();
            activeControllers.clear();
            if (ids.length > 0) {
                const at = now();
                stateDo('release', () => {
                    for (const id of ids)
                        state.release(id, at, 'process-stopped');
                    rows = state.all();
                });
            }
        },
        poke: async () => {
            if (stopped)
                return;
            stopTimer?.();
            stopTimer = undefined;
            nextAt = -1;
            await tick({ awaitAll: true });
        },
        runNow: async (id) => {
            const job = functions.find((item) => item.id === id);
            if (job === undefined)
                return { ok: false, id, reason: 'unknown-job' };
            if (!enabled(id))
                return { ok: false, id, reason: 'disabled' };
            if (running.has(id))
                return { ok: false, id, reason: 'busy' };
            if (!readyOf(job))
                return { ok: false, id, reason: 'not-ready' };
            const row = rowOf(id);
            if (row.status === 'dead') {
                stateDo('reset', () => state.reset(id));
                rows.delete(id);
                delete problems[id];
            }
            const task = execute(job);
            task.finally(() => { replan(); }).catch(() => { });
            return await task;
        },
        stats: () => ({
            nextInMs: stopped || nextAt < 0 ? -1 : Math.max(0, nextAt - now()),
            ...(lastId === undefined ? {} : { lastId }),
            ...(lastAt === undefined ? {} : { lastAt }),
            runs,
            failures,
            problems: { ...problems },
        }),
        manifest: () => functions.map((job) => {
            const row = rowOf(job.id);
            const at = dueAtOf(job);
            return {
                id: job.id,
                name: job.name,
                module: job.module,
                hard: job.hard === true,
                priority: job.priority ?? 0,
                ...(job.everyMs === undefined ? {} : { everyMs: job.everyMs }),
                enabled: enabled(job.id),
                ...(job.ready === undefined ? {} : { ready: readyOf(job) }),
                ...(at === undefined ? {} : { dueAt: new Date(at).toISOString() }),
                status: row.status,
                attempts: row.attempts,
                ...(row.lastError === undefined ? {} : { lastError: row.lastError }),
                ...(row.lastStartedAt === undefined ? {} : { lastStartedAt: new Date(row.lastStartedAt).toISOString() }),
                ...(row.lastFinishedAt === undefined ? {} : { lastFinishedAt: new Date(row.lastFinishedAt).toISOString() }),
                ...(row.nextRetryAt === undefined ? {} : { nextRetryAt: new Date(row.nextRetryAt).toISOString() }),
            };
        }),
    };
}
