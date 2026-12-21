import type { RecordsDb } from './db/store.js';
import { SESSION_PROJECTION_KIND } from './record_kinds.js';
export { SESSION_PROJECTION_KIND };
export declare const SESSION_SUMMARY_KIND = "session";
export declare const SESSION_SUMMARY_ID = "latest";
export declare const SESSION_GAP_MS: number;
export declare const SESSION_SUMMARY_PAGE = 8;
export interface SessionSummaryEntry {
    id: string;
    at: string;
    text: string;
    turns: number;
    from: string;
    to: string;
    weather?: string;
    eventIds: string[];
    chatIds: string[];
    dayIds: string[];
    keys?: string[];
    topic?: string;
}
export interface SessionSummaryStore {
    get(): SessionSummaryEntry | undefined;
    list(limit?: number, offset?: number): SessionSummaryEntry[];
    count(): number;
    rebuild(): number;
}
export declare const RECENT_SESSION_SUMMARY_COUNT = 2;
export declare function todayTimelineLines(store: SessionSummaryStore, now: number, before?: string): string[];
export declare function recentSessionSummaryLines(store: SessionSummaryStore, now?: number, limit?: number): string[];
export declare function createSessionSummaryStore(db: RecordsDb | undefined): SessionSummaryStore;
