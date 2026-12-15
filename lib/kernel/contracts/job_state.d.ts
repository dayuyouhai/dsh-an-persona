export type JobRunStatus = 'idle' | 'running' | 'retry' | 'dead';
export interface JobRunState {
    id: string;
    status: JobRunStatus;
    attempts: number;
    lastStartedAt?: number;
    lastFinishedAt?: number;
    lastError?: string;
    nextRetryAt?: number;
    runningSince?: number;
}
export interface JobStateStore {
    all(): Map<string, JobRunState>;
    begin(id: string, at: number): void;
    complete(id: string, at: number): void;
    fail(id: string, at: number, error: string, nextRetryAt: number | undefined, dead: boolean): void;
    skip(id: string, at: number, nextRetryAt: number): void;
    release(id: string, at: number, error: string): void;
    reset(id: string): void;
    recover(at: number): void;
    revive(id: string, at: number, attempts: number): void;
}
