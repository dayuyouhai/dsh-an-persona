import type { DatabaseSync } from 'node:sqlite';
export declare const MIN_AUTO_SOURCE_VERSION = 33;
export declare const PERSON_ADDED_COLUMNS: string[];
export declare const MIND_ADDED_COLUMNS: string[];
export interface LegacyMigrationResult {
    from: number;
    to: number;
    backup: string;
    ftsRebuilt: boolean;
    columnsAdded: string[];
}
export declare function autoMigrateLegacy(db: DatabaseSync, path: string, target: number): LegacyMigrationResult;
