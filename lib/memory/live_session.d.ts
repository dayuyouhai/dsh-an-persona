import type { RecordsDb } from './db/store.js';
export declare const LIVE_SESSION_KIND = "live_session";
export declare const LIVE_SESSION_GAP_MS: number;
export type LiveState = 'active' | 'closed';
export type CloseReason = 'idle' | 'gap' | 'manual';
export interface LiveSession {
    id: string;
    sourceScope: string;
    personId: string;
    state: LiveState;
    openedAt: string;
    lastActiveAt: string;
    closedAt?: string;
    closeReason?: CloseReason;
}
export interface LiveSessionStore {
    get(sourceScope: string): LiveSession | undefined;
    touch(input: {
        sourceScope: string;
        personId: string;
        at: string;
    }): LiveSession | undefined;
    closeDue(now?: number): number;
    close(sourceScope: string, reason?: CloseReason, at?: string): boolean;
}
export declare function createLiveSessionStore(db: RecordsDb | undefined, gapMs?: number): LiveSessionStore;
