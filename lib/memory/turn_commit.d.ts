import type { EventLog } from './events.js';
export declare const CARRIED_MAX_ITEMS = 24;
export declare const CARRIED_MAX_CHARS = 1200;
export declare const TURN_EVENT_SOURCE = "turn";
export interface TurnRecordDraft {
    title: string;
    what?: string;
    entities?: string[];
    stance?: string;
    weight?: number;
}
export interface TurnCommitRecord {
    id: string;
    scope: string;
    at: string;
    empty?: boolean;
    title?: string;
    what?: string;
    entities?: string[];
    stance?: string;
    weight?: number;
    reply?: string[];
}
export interface TurnCommitStore {
    commit(input: {
        scope: string;
        at: string;
        record?: TurnRecordDraft;
        reply?: string[];
        chatIds?: string[];
    }): TurnCommitRecord;
    recent(scope: string, limit?: number): TurnCommitRecord[];
    carried(scope: string, options?: {
        beforeAt?: string;
        now?: number;
    }): string[];
}
export declare function createTurnCommitStore(events: EventLog | undefined): TurnCommitStore;
