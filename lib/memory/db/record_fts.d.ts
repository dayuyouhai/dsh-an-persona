import type { DatabaseSync } from 'node:sqlite';
export declare function writeRecordFts(db: DatabaseSync, rid: number, text: string): void;
export declare function deleteRecordFts(db: DatabaseSync, rid: number): void;
export declare function deleteRecordFtsRows(db: DatabaseSync, rids: number[]): void;
