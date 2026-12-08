import type { DatabaseSync } from 'node:sqlite';
import type { DbHandle } from './connect.js';
export type OutboxOp = 'upsert' | 'delete';
export interface OutboxEvent {
    kind: string;
    recordId: string;
    op: OutboxOp;
    at: string;
    conversationId?: string;
    scope?: string;
}
export interface OutboxStatus {
    pending: number;
    lastSeq: number;
    checkpoint: number;
    dead: number;
}
export interface DrainResult {
    processed: number;
    failed: number;
    pending: number;
}
export declare function ensureIndexOutbox(db: DatabaseSync): void;
export declare function enqueueOutbox(db: DatabaseSync, event: OutboxEvent): void;
export declare function outboxStatus(db: DatabaseSync): OutboxStatus;
export declare function drainOutbox(handle: DbHandle, limit?: number): DrainResult;
export declare function drainAfterWrite(handle: DbHandle, limit?: number): void;
export declare function removeRecord(handle: DbHandle, kind: string, id: string): boolean;
export declare function removeRecordsNotIn(handle: DbHandle, kind: string, ids: string[]): number;
