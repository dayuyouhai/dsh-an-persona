import type { ModuleId } from './module.js';
export type JobOutcome = 'done' | 'skipped' | 'retry';
export interface JobSpec {
    id: string;
    name: string;
    module: ModuleId;
    when?: () => number | undefined;
    everyMs?: number;
    run: (signal: AbortSignal) => Promise<JobOutcome | void> | JobOutcome | void;
    ready?: () => boolean;
    hard?: boolean;
    priority?: number;
    retryMs?: number;
    maxAttempts?: number;
    timeoutMs?: number;
    parallel?: boolean;
}
