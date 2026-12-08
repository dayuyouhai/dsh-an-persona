import type { Ledger } from './db/ledger.js';
export declare const RECALL_LEDGER_KEY = "ledger:recall";
export interface RecallPointer {
    handle: string;
    kind: string;
    id: string;
    at: string;
    text: string;
}
export interface RecallUsage {
    count: number;
    used: number;
    at: number;
}
export interface RecallState {
    pointers: RecallPointer[];
    usage: Record<string, RecallUsage>;
}
export interface RecallStore {
    state(): RecallState;
    save(state: RecallState): void;
    pointers(): RecallPointer[];
    note(surfaced: string[], used: string[] | undefined): void;
}
export declare function createRecallStore(ledger?: Ledger): RecallStore;
