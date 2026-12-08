import type { DbHandle } from './connect.js';
export interface StatementSeed {
    id: string;
    at: string;
    scope: string;
    quote: string;
    chatId: string;
    kind: string;
    who?: string;
}
export interface StatementRecord {
    id: string;
    at: string;
    scope: string;
    quote: string;
    chatId: string;
    kind: string;
    who: string;
}
export interface StatementQuery {
    scope?: string;
    since?: string;
    until?: string;
    limit?: number;
}
export interface StatementStore {
    put(seed: StatementSeed): void;
    putMany(seeds: readonly StatementSeed[]): void;
    recent(options?: StatementQuery): StatementRecord[];
    search(needles: readonly string[], options?: StatementQuery): StatementRecord[];
    count(): number;
    hasBackfill(): boolean;
    markBackfill(at: string): void;
}
export declare function createStatementStore(handle: DbHandle): StatementStore;
