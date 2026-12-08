import type { StatementSync } from 'node:sqlite';
export interface SearchOptions {
    since?: string;
    until?: string;
    limit?: number;
    scope?: string;
    order?: 'relevance' | 'oldest' | 'recent';
}
export interface SearchDeps {
    prepare(sql: string): StatementSync;
    parse<T>(raw: unknown): T | undefined;
    clampLimit(raw: number | undefined, fallback: number): number;
}
export type RecordSearch = <T>(kind: string, query: string, options?: SearchOptions) => T[];
export declare function createRecordSearch(deps: SearchDeps): RecordSearch;
