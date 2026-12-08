import type { MonthTotal } from '../core/types.js';
import type { RecordsDb } from './db/store.js';
export declare const DEFAULT_WHO = "u-1";
export declare const DEFAULT_WEIGHT = 3;
export declare function clampWeight(raw: unknown): number;
export interface EventRecord {
    id: string;
    who: string;
    at: string;
    from: string;
    to: string;
    title: string;
    what: string;
    entities: string[];
    stance: string;
    turns: number;
    weight: number;
    source: string;
    chatIds?: string[];
    repeatOf?: string;
}
export interface EventInput {
    at?: string;
    who?: string;
    from: string;
    to: string;
    title: string;
    what: string;
    entities: string[];
    stance?: string;
    turns: number;
    weight?: number;
    source: string;
    chatIds?: string[];
    repeatOf?: string;
    scope?: string;
}
export interface EventLog {
    append(input: EventInput): EventRecord;
    all(scope?: string): EventRecord[];
    repeatCounts(ids: string[]): Map<string, number>;
    byIds(ids: string[]): Map<string, EventRecord>;
    readRecent(limit: number, scope?: string): EventRecord[];
    count(scope?: string): number;
    total(): MonthTotal;
    verify(): string[];
}
export declare const ENTITY_TERMS: string[];
export declare function canonicalEntity(raw: string): string;
export declare function aliasQueries(raw: string): string[];
export interface EventLogOptions {
    now?: () => Date;
    scope?: string;
}
export declare function createEventLog(db: RecordsDb | undefined, options?: EventLogOptions): EventLog;
export interface EventCache {
    (): EventRecord[];
    refresh(): void;
}
export declare function createEventCache(log: EventLog): EventCache;
