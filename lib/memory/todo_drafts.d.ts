import type { RecordsDb } from './db/store.js';
export interface TodoDraft {
    id: string;
    text: string;
    dueAt?: string;
    at: string;
    askedAt?: string;
    why?: string;
    quote?: string;
    action?: string;
    done?: string;
}
export declare const DRAFT_TTL_MS: number;
export declare function draftId(text: string): string;
export interface TodoDraftStore {
    all(now?: number): TodoDraft[];
    propose(entries: Array<{
        text: string;
        at?: string;
        why?: string;
        quote?: string;
        action?: string;
        done?: string;
    }>, now?: number): TodoDraft[];
    markAsked(ids: string[], now?: number): number;
    remove(ids: string[]): void;
    prune(now?: number): number;
}
export declare function createTodoDraftStore(db: RecordsDb | undefined): TodoDraftStore;
