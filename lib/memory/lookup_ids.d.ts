import type { MemoryHit } from './lookup_hit.js';
import type { ChatRow } from './lookup_kernel.js';
import type { RecallPointer } from './recall_store.js';
import type { SummaryIndex } from './summary_index.js';
export declare function normalizeHandle(raw: string): string;
export interface ExactIdDeps {
    summary?: SummaryIndex;
    chatById?: (id: string) => ChatRow | undefined;
}
export declare function resolveExactHits(ids: string[], deps: ExactIdDeps): MemoryHit[];
export declare function resolveIdHits(ids: string[], pointers: RecallPointer[], deps: ExactIdDeps): MemoryHit[];
export declare function resolvePointerHits(pointers: RecallPointer[], ids: string[]): MemoryHit[];
