import type { RecordsDb } from './db/store.js';
export declare const DAY_SUMMARY_KIND = "day";
export declare const DAY_SUMMARY_PAGE = 8;
export declare const DAY_SUMMARY_MAX_SECTIONS = 8;
export interface DaySection {
    id: string;
    from: string;
    to: string;
    title: string;
    summary: string;
    eventIds: string[];
    chatIds?: string[];
    weight: number;
    keys?: string[];
    topic?: string;
    cues?: string[];
    cuesVersion?: number;
}
export interface DaySummarySources {
    events: number;
    sections: number;
}
export type DaySummaryStatus = 'draft' | 'final';
export interface DaySummaryEntry {
    id: string;
    date: string;
    at: string;
    headline: string;
    sections: DaySection[];
    sources: DaySummarySources;
    model?: string;
    status?: DaySummaryStatus;
    updatedAt?: string;
    finalAt?: string;
    keys?: string[];
    topic?: string;
    cues?: string[];
}
export interface DaySectionInput {
    id?: string;
    from: string;
    to: string;
    title: string;
    summary: string;
    eventIds: string[];
    chatIds?: string[];
    weight?: number;
    cues?: string[];
    cuesVersion?: number;
}
export interface PutDaySummaryInput {
    date: string;
    at?: string;
    headline?: string;
    sections: DaySectionInput[];
    sources: DaySummarySources;
    model?: string;
    status?: DaySummaryStatus;
    finalAt?: string;
}
export interface DaySectionRow extends DaySection {
    date: string;
    headline: string;
    status: DaySummaryStatus;
}
export interface DaySectionPage {
    rows: DaySectionRow[];
    total: number;
}
export interface DaySummaryStore {
    get(date: string): DaySummaryEntry | undefined;
    has(date: string): boolean;
    list(limit?: number, offset?: number): DaySummaryEntry[];
    count(): number;
    page(limit?: number, offset?: number): DaySectionPage;
    put(input: PutDaySummaryInput): DaySummaryEntry | undefined;
    cuesStatus?(): import('./day_cues.js').DayCuesStatus;
    cuesRun?(stop?: boolean): import('./day_cues.js').DayCuesStatus;
}
export declare function daySummaryId(date: string): string;
export declare function daySummaryFinal(entry: DaySummaryEntry | undefined): boolean;
export declare function createDaySummaryStore(db: RecordsDb | undefined): DaySummaryStore;
export declare function dayDigestLines(store: Pick<DaySummaryStore, 'get'>, now?: number, days?: number): string[];
