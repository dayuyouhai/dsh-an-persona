import type { RecordsDb } from './db/store.js';
export declare const DAILY_DIARY_KIND = "diary";
export declare const DAILY_DIARY_PAGE = 2;
export interface DailyDiarySources {
    mind: number;
    events: number;
    learn: number;
    chat: number;
    sections?: number;
}
export interface DailyDiaryTrace {
    dayId?: string;
    eventIds: string[];
    chatIds: string[];
}
export interface DailyDiaryEntry {
    id: string;
    date: string;
    at: string;
    title: string;
    text: string;
    sources: DailyDiarySources;
    trace?: DailyDiaryTrace;
    model?: string;
    status?: 'draft' | 'final';
    updatedAt?: string;
    finalAt?: string;
    keys?: string[];
    topic?: string;
}
export interface PutDailyDiaryInput {
    date: string;
    at?: string;
    title?: string;
    text: string;
    sources: DailyDiarySources;
    trace?: DailyDiaryTrace;
    model?: string;
    status?: 'draft' | 'final';
    finalAt?: string;
}
export interface DailyDiaryStore {
    get(date: string): DailyDiaryEntry | undefined;
    has(date: string): boolean;
    list(limit?: number, offset?: number): DailyDiaryEntry[];
    count(): number;
    latestDraft(): DailyDiaryEntry | undefined;
    put(input: PutDailyDiaryInput): DailyDiaryEntry | undefined;
}
export declare function diaryId(date: string): string;
export declare function dailyDiaryFinal(entry: DailyDiaryEntry | undefined): boolean;
export declare function createDailyDiaryStore(db: RecordsDb | undefined): DailyDiaryStore;
