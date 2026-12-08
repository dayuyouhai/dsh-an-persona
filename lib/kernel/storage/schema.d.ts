import type { DatabaseSync } from 'node:sqlite';
export declare const SCHEMA_VERSION = 35;
export declare function migrate(db: DatabaseSync): void;
