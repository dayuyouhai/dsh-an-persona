import type { RecordsDb } from './db/store.js';
export interface ReasoningEntry {
    id: string;
    at: string;
    trigger?: string;
    said?: string;
    turnId?: string;
    text: string;
}
export interface ReasoningRecordInput {
    text: string;
    said?: string;
    trigger?: string;
    turnId?: string;
    scope?: string;
    at?: string;
}
export interface ReasoningLog {
    record(input: ReasoningRecordInput): ReasoningEntry | undefined;
    rows(options: {
        limit: number;
        oldest?: boolean;
        since?: string;
        until?: string;
    }): ReasoningEntry[];
    search(query: string, options?: {
        since?: string;
        until?: string;
        limit?: number;
    }): ReasoningEntry[];
    count(): number;
    writeFailures(): number;
}
export interface ReasoningLogOptions {
    scope?: string;
    now?: () => Date;
    onFailure?: (error: unknown) => void;
}
export declare function createReasoningLog(db: RecordsDb | undefined, options?: ReasoningLogOptions): ReasoningLog;
