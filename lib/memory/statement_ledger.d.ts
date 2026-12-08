import type { StatementRecord, StatementStore } from './db/statement_store.js';
export type StatementKind = 'utterance/short' | 'statement' | 'preference' | 'place';
export interface StatementBody {
    quote: string;
    chatId: string;
    kind: StatementKind;
    who?: string;
}
export interface LedgerEntry {
    id: string;
    at: string;
    role: 'user' | 'persona';
    text: string;
}
export declare function isQuestion(text: string): boolean;
export declare function isPlaceQuery(text: string): boolean;
export declare function preferenceObjectOf(text: string): string;
export declare function isStatementText(text: string): boolean;
export declare function statementOf(entry: Pick<LedgerEntry, 'role' | 'text'>, who?: string): StatementBody | undefined;
export declare function writeStatement(store: StatementStore | undefined, scope: string, entry: LedgerEntry): string | undefined;
export declare function backfillStatements(store: StatementStore | undefined, entries: readonly LedgerEntry[], scope: string, now?: Date): number;
export interface ReadStatementOptions {
    query: string;
    needles: readonly string[];
    limit: number;
    since?: string;
    until?: string;
    scope?: string;
}
export declare function readStatements(store: StatementStore | undefined, options: ReadStatementOptions): StatementRecord[];
