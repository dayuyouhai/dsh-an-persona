import type { ContextSlotPlan } from './context_plan.js';
import type { LookupRequest, MemoryHit } from './lookup.js';
export interface SlotRecallDeps {
    lookup: (request: LookupRequest) => MemoryHit[];
    muted: ReadonlySet<string>;
}
export declare function recallExpand(deps: SlotRecallDeps, slot: ContextSlotPlan, vector?: Float32Array): MemoryHit[];
export declare function recallBm25(deps: SlotRecallDeps, slot: ContextSlotPlan, vector?: Float32Array): MemoryHit[];
export declare function recallLiteral(deps: SlotRecallDeps, slot: ContextSlotPlan, vector?: Float32Array): MemoryHit[];
