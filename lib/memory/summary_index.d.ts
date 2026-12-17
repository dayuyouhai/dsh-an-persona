import type { RecordsDb } from './db/store.js';
import type { DaySummaryStore } from './day_summary.js';
import type { SessionSummaryStore } from './session_summary.js';
export type SummaryLevel = 'day' | 'section' | 'session';
export interface SummaryCounts {
    sessions: number;
    chats: number;
}
export interface SummaryNode {
    key: string;
    id: string;
    level: SummaryLevel;
    parentKey?: string;
    date: string;
    from: string;
    to: string;
    title: string;
    text: string;
    keys: string[];
    topic: string;
    keyHit?: boolean;
    cues: string[];
    cueHit?: boolean;
    eventIds: string[];
    sessionIds: string[];
    chatIds: string[];
    childKeys: string[];
    counts: SummaryCounts;
}
export interface SummarySearchInput {
    query?: string;
    since?: string;
    until?: string;
    limit?: number;
    level?: SummaryLevel;
}
export interface SummaryIndexDeps {
    records?: RecordsDb;
    day?: Pick<DaySummaryStore, 'get' | 'list'>;
    session?: Pick<SessionSummaryStore, 'list'>;
}
export interface SummaryIndex {
    search(input: SummarySearchInput): SummaryNode[];
    node(key: string): SummaryNode | undefined;
    sectionOf(sessionKey: string): SummaryNode | undefined;
    sectionAt(at: string): SummaryNode | undefined;
    sessionAt(at: string): SummaryNode | undefined;
}
export declare function summaryQuery(text: string): string;
export declare function summaryLine(node: SummaryNode, now?: number): string;
export declare function createSummaryIndex(deps: SummaryIndexDeps): SummaryIndex;
