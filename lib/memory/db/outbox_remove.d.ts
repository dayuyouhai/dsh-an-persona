import type { DbHandle } from './connect.js';
export declare function removeRecord(handle: DbHandle, kind: string, id: string): boolean;
export declare function removeRecordsNotIn(handle: DbHandle, kind: string, ids: string[]): number;
