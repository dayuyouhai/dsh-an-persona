import type { DatabaseSync } from 'node:sqlite';
export declare function schemaVersionOf(db: DatabaseSync): number;
export declare function assertSchemaCurrent(db: DatabaseSync, path: string, targetVersion: number): void;
export declare function isSchemaOutdated(error: unknown): boolean;
