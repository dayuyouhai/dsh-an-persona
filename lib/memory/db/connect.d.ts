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
    follow(child: DbHandle): void;
    close(): void;
}
export interface DbOpenResult {
    handle?: DbHandle;
    error?: string;
}
export declare function handleOf(path: string): DbHandle | undefined;
export declare function dbPathOf(dataDir: string): string;
export declare function closeDb(dataDir: string, options?: {
    file?: string;
}): void;
export declare function openHandle(path: string, open: () => DatabaseSync, stats?: (db: DatabaseSync) => DbStats): DbHandle;
export declare function openDb(dataDir: string, options?: {
    file?: string;
}): DbOpenResult;
