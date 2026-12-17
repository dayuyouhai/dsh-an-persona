import type { DatabaseSync } from 'node:sqlite';
import type { RecordsDb } from './db/store.js';
export declare const SUMMARY_KEYS_VERSION = 3;
export declare const KEY_TEXT_LIMIT = 60;
export interface SummaryKeyPart {
    part: string;
    keys: string[];
}
export interface SummaryKeyHit {
    kind: string;
    id: string;
    part: string;
    keys: string[];
    score: number;
}
export interface SummaryKeyWrite {
    kind: string;
    id: string;
    at: string;
    keys: string[];
    parts?: SummaryKeyPart[];
}
export interface SummaryKeySource {
    chatIds?: string[];
    eventIds?: string[];
    from?: string;
    to?: string;
    fallback?: string[];
}
export interface SummaryCuePart {
    part: string;
    cues: string[];
}
export interface SummaryCueHit {
    kind: string;
    id: string;
    part: string;
    cues: string[];
    score: number;
}
export interface SummaryCueWrite {
    kind: string;
    id: string;
    at: string;
    parts: SummaryCuePart[];
}
export declare function ensureSummaryKeysTable(db: DatabaseSync): void;
export declare function ensureSummaryCuesTable(db: DatabaseSync): void;
export declare function summaryKeysOfTexts(texts: string[], limit?: number): string[];
export declare function summaryKeysOfRecord(records: RecordsDb, source: SummaryKeySource, limit?: number): string[];
export declare function writeSummaryKeys(db: DatabaseSync, input: SummaryKeyWrite): void;
export declare function deleteSummaryKeys(db: DatabaseSync, kind: string, id: string): void;
export declare function deleteSummaryKeysOfKind(db: DatabaseSync, kind: string): void;
export declare function writeSummaryCues(db: DatabaseSync, input: SummaryCueWrite): void;
export declare function deleteSummaryCues(db: DatabaseSync, kind: string, id: string): void;
export declare function deleteSummaryCuesOfKind(db: DatabaseSync, kind: string): void;
export declare function searchSummaryCues(db: DatabaseSync, query: string, limit?: number): SummaryCueHit[];
export declare function searchSummaryKeys(db: DatabaseSync, query: string, limit?: number): SummaryKeyHit[];
export declare function rebuildSummaryKeys(records: RecordsDb): number;
export declare function ensureSummaryKeys(records: RecordsDb): number;
