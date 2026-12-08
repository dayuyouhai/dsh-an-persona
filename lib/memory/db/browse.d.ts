import type { DbHandle } from './connect.js';
export type DbTableGroup = 'memory' | 'persona' | 'people' | 'index' | 'ledger' | 'shadow' | 'other';
export interface DbTableInfo {
    name: string;
    group: DbTableGroup;
    hidden: boolean;
    rows: number | null;
    searchable: boolean;
    sql: string;
}
export interface DbTablesView {
    path: string;
    bytes: number;
    schemaVersion: string;
    generatedAt: string;
    tables: DbTableInfo[];
    degraded: string[];
}
export interface DbColumnInfo {
    name: string;
    type: string;
    pk: number;
}
export interface DbRowsQuery {
    table: string;
    limit: number;
    cursor?: string;
    q?: string;
    col?: string;
}
export interface DbRowsView {
    table: string;
    columns: DbColumnInfo[];
    rows: Array<Array<string | number | null>>;
    total: number | null;
    hasMore: boolean;
    nextCursor: string | null;
    elapsedMs: number;
    q: string;
    col: string;
}
export interface DbSearchHit {
    snippet: string;
}
export interface DbSearchGroup {
    table: string;
    group: DbTableGroup;
    column: string;
    hits: DbSearchHit[];
    more: boolean;
}
export interface DbSearchView {
    q: string;
    groups: DbSearchGroup[];
    partial: boolean;
    capped: boolean;
    scannedTables: number;
    totalTables: number;
    elapsedMs: number;
    degraded: string[];
}
export interface DbBrowseApi {
    tables(): Promise<DbTablesView>;
    rows(query: DbRowsQuery): Promise<DbRowsView>;
    search(query: string, limit: number): Promise<DbSearchView>;
}
type DbBrowseErrorCode = 'bad-table' | 'bad-column' | 'bad-cursor' | 'db-query-failed';
export declare class DbBrowseError extends Error {
    readonly code: DbBrowseErrorCode;
    constructor(code: DbBrowseErrorCode, message: string);
}
export declare function createDbBrowser(handle: DbHandle): DbBrowseApi;
export declare function defaultBrowseLimit(raw: number | undefined): number;
export {};
