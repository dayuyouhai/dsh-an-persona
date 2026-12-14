import type { RecordsDb } from './db/store.js';
export interface TermPref {
    text: string;
    at: string;
}
export interface TermPrefStore {
    current(): TermPref | undefined;
    set(text: string, now?: Date): TermPref | undefined;
    clear(): void;
}
export interface TermHeardStore {
    latest(): TermPref | undefined;
    note(text: string, now?: Date): TermPref | undefined;
}
export declare function createTermPrefStore(db: RecordsDb | undefined): TermPrefStore;
export declare function createTermHeardStore(db: RecordsDb | undefined): TermHeardStore;
