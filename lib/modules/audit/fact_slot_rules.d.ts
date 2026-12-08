import { type TimeAnchor } from '../../memory/fact_rules.js';
export declare function stripPolarity(value: string): string;
export interface SlotRow {
    id: string;
    value: string;
    validFrom: string;
    validTo: string;
}
export interface SlotVerdict {
    status: 'rejected' | 'disputed' | 'active';
    reasonCode: string;
    conflictIds?: string[];
    supersedeIds?: string[];
}
export declare function reconcileSlot(input: {
    slot: string;
    value: string;
    anchor: TimeAnchor;
    rows: SlotRow[];
}): SlotVerdict;
