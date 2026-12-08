import type { EventRow } from './lookup_kernel.js';
import type { RecordsDb } from './db/store.js';
export interface EventSource {
    (): EventRow[];
    repeatCounts?(ids: string[]): Map<string, number>;
    byIds?(ids: string[]): Map<string, EventRow>;
}
export interface KindQueryOptions {
    limit: number;
    oldest: boolean;
    since?: string | undefined;
    until?: string | undefined;
    scope?: string | undefined;
}
export declare function queryKind<T>(db: RecordsDb | undefined, kind: string, query: string, options: KindQueryOptions): T[] | undefined;
export declare function preferSql<T>(rows: T[] | undefined, options: {
    limit: number;
    query: string;
}): rows is T[];
