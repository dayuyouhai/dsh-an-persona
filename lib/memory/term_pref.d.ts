import type { RecordsDb } from './db/store.js';
export interface TermPref {
    text: string;
    at: string;
}
export declare const TERM_PREF_TTL_DAYS = 7;
export interface TermPrefStore {
    current(now?: Date): TermPref | undefined;
    set(text: string, now?: Date): TermPref | undefined;
    clear(): void;
}
export declare function createTermPrefStore(db: RecordsDb | undefined): TermPrefStore;
