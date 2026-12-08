import type { MonthTotal } from '../core/types.js';
import type { RecordsDb } from './db/store.js';
export type ObjectiveKind = 'message-observed' | 'action-taken' | 'lifecycle' | 'note';
export interface ObjectiveRecord {
    id: string;
    at: string;
    kind: ObjectiveKind;
    text: string;
    source: string;
    meta?: Record<string, string | number | boolean>;
}
export interface ObjectiveInput {
    kind: ObjectiveKind;
    text: string;
    source: string;
    at?: string;
    meta?: Record<string, string | number | boolean>;
    scope?: string;
}
export interface ObjectiveLog {
    append(input: ObjectiveInput): ObjectiveRecord;
    readRecent(limit: number, scope?: string): ObjectiveRecord[];
    readPage(offset: number, limit: number, scope?: string): ObjectiveRecord[];
    count(scope?: string): number;
    total(): MonthTotal;
    verify(): string[];
}
export interface ObjectiveOptions {
    now?: () => Date;
    scope?: string;
}
export declare function createObjectiveLog(db: RecordsDb | undefined, options?: ObjectiveOptions): ObjectiveLog;
