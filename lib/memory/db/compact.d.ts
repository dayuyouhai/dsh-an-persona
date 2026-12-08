import type { DbHandle } from './connect.js';
export interface DbSpace {
    dbBytes: number;
    walBytes: number;
    pageSize: number;
    pageCount: number;
    freePages: number;
    freeBytes: number;
}
export type CompactNeed = 'none' | 'checkpoint' | 'vacuum';
export interface CompactResult {
    action: CompactNeed;
    before: DbSpace;
    after: DbSpace;
    error?: string;
}
export declare function spaceOf(handle: DbHandle): DbSpace;
export declare function compactNeed(space: DbSpace, force?: boolean): CompactNeed;
export declare function vacuumRequested(handle: DbHandle): boolean;
export declare function compactDb(handle: DbHandle, options?: {
    force?: boolean;
}): CompactResult;
