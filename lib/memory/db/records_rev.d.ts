import type { DatabaseSync } from 'node:sqlite';
export declare function ensureRecordRev(db: DatabaseSync): void;
export declare function bumpRecordRev(db: DatabaseSync, kind: string): void;
export declare const OBJECT_KEYWORD_REV = "#object-keyword";
export declare function bumpDeletedRecord(db: DatabaseSync, kind: string): void;
export declare function recordRev(db: DatabaseSync, kind: string): number;
export declare function recordRevOf(db: DatabaseSync, kinds: readonly string[]): number;
export declare function recordRevOutside(db: DatabaseSync, excluded: readonly string[]): number;
