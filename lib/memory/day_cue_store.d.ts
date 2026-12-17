import type { DbHandle } from './db/connect.js';
export interface DayCueAsk {
    id: string;
    kind: string;
    query: string;
    source: string;
    at: string;
    attempts: number;
    dead: boolean;
    lastError: string;
    nextAt: string;
}
export interface DayCueFailure {
    key: string;
    attempts: number;
    dead: boolean;
    nextAt: string;
    lastError: string;
}
export type DayCueKind = 'day' | 'fact';
export interface DayCueAskStore {
    add(input: {
        kind?: DayCueKind;
        query: string;
        source: string;
        at: string;
    }): boolean;
    pending(kind: DayCueKind, now: number, limit?: number): DayCueAsk[];
    count(kind: DayCueKind): number;
    fail(id: string, error: string, now: number): {
        dead: boolean;
        attempts: number;
    };
    resolve(id: string): void;
    releaseAll(kind: DayCueKind): void;
}
export declare function createDayCueAskStore(handle: DbHandle): DayCueAskStore;
export interface DayCueFailureStore {
    get(key: string): DayCueFailure | undefined;
    fail(key: string, error: string, now: number): {
        dead: boolean;
        attempts: number;
    };
    clear(key: string): void;
    clearAll(): void;
    latestError(): string | undefined;
}
export declare function createDayCueFailureStore(handle: DbHandle): DayCueFailureStore;
