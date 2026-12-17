import { type RecordVectorRow } from './records_vector.js';
import type { DbHandle } from './connect.js';
import type { SearchOptions } from './search.js';
import { type OutboxStatus } from './index_outbox.js';
import { type SummaryCueHit, type SummaryCuePart, type SummaryKeyHit, type SummaryKeyPart } from '../summary_keys.js';
export declare function textOf(value: unknown, depth?: number): string;
export interface RecordInput {
    kind: string;
    id: string;
    at: string;
    body: unknown;
    text?: string;
    scope?: string;
    keys?: string[];
    keyParts?: SummaryKeyPart[];
    cueParts?: SummaryCuePart[];
    skipLayers?: boolean;
    skipBodyFts?: boolean;
}
export interface ListOptions {
    since?: string;
    until?: string;
    limit?: number;
    offset?: number;
    oldest?: boolean;
    scope?: string;
    all?: boolean;
}
export type { SearchOptions } from './search.js';
export interface KindStat {
    kind: string;
    count: number;
    firstAt: string;
    lastAt: string;
}
export interface RecordsDb {
    put(input: RecordInput): void;
    putMany(inputs: RecordInput[]): number;
    transact(work: () => void): void;
    get<T>(kind: string, id: string): T | undefined;
    rowId(kind: string, id: string): number | undefined;
    ids(kind: string, scope?: string): string[];
    list<T>(kind: string, options?: ListOptions): T[];
    count(kind: string, scope?: string): number;
    search<T>(kind: string, query: string, options?: SearchOptions): T[];
    searchKeys(query: string, limit?: number): SummaryKeyHit[];
    searchCues(query: string, limit?: number): SummaryCueHit[];
    remove(kind: string, id: string): boolean;
    removeNotIn(kind: string, ids: string[]): number;
    kinds(): KindStat[];
    query<T>(sql: string, params?: Array<string | number>): T[];
    vectorRows?: () => RecordVectorRow[];
    stats(): {
        records: number;
        indexed: number;
        bytes: number;
    };
    outbox(): OutboxStatus;
    drainPending(): void;
    close(): void;
    reopen(): boolean;
}
export interface RecordsDbOptions {
    personOf?: (scope: string) => string;
    deferDrain?: boolean;
    layers?: DbHandle;
}
export declare function createRecordsDb(initial: DbHandle, options?: RecordsDbOptions): RecordsDb;
