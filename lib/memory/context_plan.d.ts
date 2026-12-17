import type { LookupKind } from './lookup_hit.js';
import type { FileRowLike } from './lookup_kernel.js';
export declare const EVIDENCE_SLOTS: readonly ["object", "summary", "time", "person", "expand", "knowledge", "literal", "self", "fact", "place", "quote", "artifact", "event", "query", "preference", "general", "bm25"];
export type EvidenceSlot = (typeof EVIDENCE_SLOTS)[number];
export interface ContextSlotPlan {
    slot: EvidenceSlot;
    query: string;
    retrievalQuery?: string;
    kinds: LookupKind[];
    limit: number;
    required: boolean;
    label?: string;
    vector?: Float32Array;
    onFiles?: (rows: FileRowLike[]) => void;
    order?: 'oldest' | 'recent';
    since?: string;
    until?: string;
    selfFacts?: boolean;
    gapOnMiss?: boolean;
    lexicalOnly?: boolean;
}
export interface ContextPlan {
    text: string;
    slots: ContextSlotPlan[];
    dated: boolean;
    wrote: boolean;
}
export declare const GENERAL_RECALL_MAX = 5;
export declare const IDENTITY: RegExp;
export declare function planContext(input: {
    text: string;
    now: number;
    before?: string;
}): ContextPlan;
