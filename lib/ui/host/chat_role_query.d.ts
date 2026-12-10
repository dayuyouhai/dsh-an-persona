import type { RecordsDb } from '../../memory/db/store.js';
export declare function userSpokeAfter(db: RecordsDb, kind: string, scope: string, at: string): boolean;
export declare function lastUserSpokeAt(db: RecordsDb, kind: string, scope: string, before?: string): string | undefined;
