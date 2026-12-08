import type { Ledger } from '../memory/db/ledger.js';
import type { TodoWriteReport } from './todo_writes.js';
export interface LookupReceipt {
    rounds: number;
    hits: number;
    empty: number;
    scopes: string[];
}
export interface WriteReceipt {
    mind: number;
    mark: number;
    experience: number;
    chat: number;
}
export interface AttachmentReceipt {
    images: number;
    admitted: number;
}
export interface ActionReceipt {
    name: string;
    ok: boolean;
    line: string;
}
export interface TurnReceipt {
    turnId: string;
    at: string;
    lookup: LookupReceipt;
    todos: TodoWriteReport[];
    actions: ActionReceipt[];
    writes: WriteReceipt;
    attachments: AttachmentReceipt;
}
export interface ReceiptInput {
    turnId: string;
    at: number;
    lookup: LookupReceipt;
    todos: TodoWriteReport[];
    actions?: ActionReceipt[];
    mind: boolean;
    mark: boolean;
    experience: number;
    chat: number;
    images: number;
    admitted: number;
}
export declare function buildReceipt(input: ReceiptInput): TurnReceipt;
export declare function receiptLines(receipt: TurnReceipt | undefined): string[];
export declare function receiptKey(scope: string): string;
export interface ReceiptStore {
    save(scope: string, receipt: TurnReceipt): void;
    read(scope: string): TurnReceipt | undefined;
}
export declare function createReceiptStore(ledger: Ledger): ReceiptStore;
