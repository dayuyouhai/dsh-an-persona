import type { RecordsDb } from './store.js';
export interface PoolOptions<T> {
    kind: string;
    idOf: (row: T) => string;
    atOf: (row: T) => string;
}
export interface RecordPool<T> {
    all(): T[];
    get(id: string): T | undefined;
    put(row: T): void;
    remove(id: string): void;
    replace(rows: T[]): void;
    count(): number;
}
export declare function createRecordPool<T>(db: RecordsDb | undefined, options: PoolOptions<T>): RecordPool<T>;
