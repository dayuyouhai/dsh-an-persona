import type { ExecutionPlan } from '../behavior/executor.js';
import type { PlannedAction } from '../behavior/guards/base.js';
import type { ActionReceipt, LookupReceipt, TurnReceipt } from './receipt.js';
import type { TodoWriteReport } from './todo_writes.js';
export interface OutboundReceiptInput {
    action: PlannedAction;
    plan: ExecutionPlan;
    allowed: boolean;
    heldStart: number;
    turnId: string;
    at: number;
    lookup: LookupReceipt;
    todos: TodoWriteReport[];
    actions: ActionReceipt[];
    mind: boolean;
    mark: boolean;
    experience: number;
    images: number;
    admitted: number;
    onMessage?: (text: string, index: number) => boolean | void;
    saveReceipt?: (receipt: TurnReceipt) => void;
}
export interface OutboundReceiptResult {
    action: PlannedAction;
    plan: ExecutionPlan;
    receipt: TurnReceipt;
}
export declare function applyOutboundReceipt(input: OutboundReceiptInput): OutboundReceiptResult;
