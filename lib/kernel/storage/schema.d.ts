import type { DatabaseSync } from 'node:sqlite';
export declare const SCHEMA_VERSION = 37;
export declare function migrate(db: DatabaseSync): void;
