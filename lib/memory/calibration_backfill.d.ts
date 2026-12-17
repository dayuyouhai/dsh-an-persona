import type { DbHandle } from './db/connect.js';
export type CalibrationBackfillState = 'idle' | 'running' | 'done' | 'paused' | 'error';
export interface CalibrationCoverageMonth {
    ym: string;
    samples: number;
    pending: number;
}
export interface CalibrationCoverage {
    months: CalibrationCoverageMonth[];
    emptyMonths: string[];
    thinMonths: string[];
    pendingA: number;
    pendingB: number;
}
export interface CalibrationBackfillStatus {
    status: CalibrationBackfillState;
    processedQueries: number;
    questions: number;
    skippedInsufficient: number;
    skippedCovered: number;
    cursorAt: string;
    untilAt: string;
    lastBatchAt?: string;
    lastError?: string;
    coverage: CalibrationCoverage;
}
export type CalibrationBackfillView = CalibrationBackfillStatus;
export interface ChatHistoryEntry {
    id: string;
    at: string;
    role: string;
    text: string;
}
export interface CalibrationBackfill {
    status(): CalibrationBackfillStatus;
    tick(): Promise<'done' | 'skipped'>;
    run(): Promise<CalibrationBackfillStatus>;
    pause(): void;
    reset(): void;
    stop(): void;
}
export interface CalibrationBackfillDeps {
    db: DbHandle;
    chat: {
        all(): readonly ChatHistoryEntry[];
    };
    now?: () => Date;
    scope?: string;
}
export declare const MONTH_MIN_SAMPLES = 2;
export declare const MIN_PENDING_A = 10;
export declare const MIN_PENDING_B = 5;
export declare function createCalibrationBackfill(deps: CalibrationBackfillDeps): CalibrationBackfill;
