import type { ChatRow, LookupKind, LookupScope, MemoryHit } from './lookup_kernel.js';
export { contentHashOf } from './content_hash.js';
export declare const RETRIEVAL_TRACE_VERSION = 2;
export interface RetrievalHitTrace {
    key: string;
    id?: string;
    kind?: LookupKind;
    at: string;
    chars: number;
    role?: string;
    contentHash: string;
}
export interface RetrievalChannelTrace {
    name: 'fts' | 'ranked' | 'passages' | 'vector';
    candidates: number;
    selected: number;
    note?: string;
}
export interface RetrievalTrace {
    version: typeof RETRIEVAL_TRACE_VERSION;
    at: string;
    scope: LookupScope;
    queryHash: string;
    needles: string[];
    limit: number;
    oldest: boolean;
    mode: string;
    channels: RetrievalChannelTrace[];
    selected: RetrievalHitTrace[];
    uniqueSelected: number;
    durationMs?: number;
    tokensUsed?: number;
    indexBuiltAt?: string;
    indexAgeMs?: number;
    note?: string;
}
export type RetrievalTraceSink = (trace: RetrievalTrace) => void;
export declare function queryHashOf(query: string): string;
export declare function hitTraceOf(row: ChatRow): RetrievalHitTrace;
export declare function memoryHitTraceOf(hit: MemoryHit): RetrievalHitTrace;
export declare function uniqueContentCount(hits: RetrievalHitTrace[]): number;
export declare function retrievalTraceLine(trace: RetrievalTrace): string;
