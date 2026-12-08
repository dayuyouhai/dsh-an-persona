import { DatabaseSync } from 'node:sqlite';
export interface DbStats {
    records: number;
    bytes: number;
}
export interface DbHandle {
    readonly db: DatabaseSync;
    readonly path: string;
    stats(): DbStats;
    transact(work: () => void): void;
    reopen(): boolean;
    close(): void;
}
export interface DbOpenResult {
    handle?: DbHandle;
    error?: string;
}
export declare function dbPathOf(dataDir: string): string;
export declare function closeDb(dataDir: string, options?: {
    file?: string;
}): void;
export declare function openDb(dataDir: string, options?: {
    file?: string;
}): DbOpenResult;
