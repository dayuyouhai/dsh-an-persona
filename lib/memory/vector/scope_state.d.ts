import type { DatabaseSync } from 'node:sqlite';
import type { DbHandle } from '../db/connect.js';
export declare function ensureScopeState(db: DatabaseSync): void;
export interface ScopeState {
    seenRev: number;
    tailRid: number;
    points: number;
}
export declare function readScopeState(handle: DbHandle, scope: string): ScopeState | undefined;
export declare function writeScopeState(handle: DbHandle, scope: string, state: ScopeState): void;
export declare function clearScopeState(handle: DbHandle, scope: string): void;
export interface SyncCheck {
    intact: boolean;
    rev?: number;
    state?: ScopeState;
}
export declare function scopeNeedsSync(check: SyncCheck): boolean;
