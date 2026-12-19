import type { Clock, TimerService } from '../../core/clock.js';
import type { JobOutcome, JobSpec } from '../contracts/jobs.js';
import type { JobRunState, JobStateStore } from '../contracts/job_state.js';
export interface ScheduleTrace {
    at: string;
    id?: string;
    kind: 'run' | 'error' | 'skip';
    reason?: string;
    ms?: number;
}
export interface ScheduleStats {
    nextInMs: number;
    lastId?: string;
    lastAt?: string;
    runs: number;
    failures: number;
    problems: Record<string, string>;
}
export interface ScheduleJobView {
    id: string;
    name: string;
    module: JobSpec['module'];
    dueAt?: string;
    hard: boolean;
    priority: number;
    everyMs?: number;
    enabled: boolean;
    ready?: boolean;
    status: JobRunState['status'];
    attempts: number;
    lastError?: string;
    lastStartedAt?: string;
    lastFinishedAt?: string;
    nextRetryAt?: string;
}
export interface RunNowResult {
    ok: boolean;
    id: string;
    reason?: string;
    outcome?: JobOutcome;
}
export interface ScheduleKernel {
    start(): void;
    stop(): void;
    poke(): Promise<void>;
    runNow(id: string): Promise<RunNowResult>;
    stats(): ScheduleStats;
    manifest(): ScheduleJobView[];
}
export interface ScheduleKernelDeps {
    functions: readonly JobSpec[];
    clock: Clock;
    timer: TimerService;
    state?: JobStateStore;
    tickMs?: number;
    retryMs?: number;
    maxAttempts?: number;
    timeoutMs?: number;
    maxParallel?: number;
    enabled?: (id: string) => boolean;
    onTrace?: (entry: ScheduleTrace) => void;
}
export declare function createScheduleKernel(deps: ScheduleKernelDeps): ScheduleKernel;
