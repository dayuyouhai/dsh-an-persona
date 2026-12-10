import type { DatabaseSync } from 'node:sqlite';
export declare function ensureRecordFtsMap(db: DatabaseSync): void;
export declare function syncRecordFtsMap(db: DatabaseSync): boolean;
export declare function invalidateRecordFtsMap(db: DatabaseSync): void;
export declare function writeRecordFts(db: DatabaseSync, rid: number, text: string): void;
export declare function deleteRecordFts(db: DatabaseSync, rid: number): void;
