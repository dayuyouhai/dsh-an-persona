import { type ContextPlan, type EvidenceSlot } from './context_plan.js';
import { type SummaryIndex } from './summary_index.js';
import type { ChatRow } from './lookup_kernel.js';
import type { LookupRequest, MemoryHit } from './lookup.js';
export declare const EVIDENCE_MAX_ITEM_CHARS = 140;
export type EvidenceStatus = 'hit' | 'weak' | 'miss' | 'conflict';
export interface EvidenceItem {
    slot: EvidenceSlot;
    status: Exclude<EvidenceStatus, 'miss'>;
    hit: MemoryHit;
    raw: MemoryHit;
    full: string;
    claim: string;
    inline?: boolean;
    ambient?: boolean;
    slots?: EvidenceSlot[];
    label?: string;
    labels?: string[];
    sessionSummary?: string;
    score?: number;
}
export interface EvidenceCoverage {
    status: EvidenceStatus;
    required: boolean;
    items: number;
}
export interface EvidenceGap {
    slot: EvidenceSlot;
    required: boolean;
    reason: string;
    hint: string;
    label?: string;
}
export interface EvidencePack {
    items: EvidenceItem[];
    coverage: Partial<Record<EvidenceSlot, EvidenceCoverage>>;
    gaps: EvidenceGap[];
    complete: boolean;
    chars: number;
    tokens: number;
    note?: string;
}
export interface CompileEvidenceDeps {
    lookup: (request: LookupRequest) => MemoryHit[];
    vectorize: (request: LookupRequest) => Promise<LookupRequest>;
    ready: () => boolean;
    muted: ReadonlySet<string>;
    now: number;
    before?: string;
    maxItems?: number;
    gate?: 'strict' | 'wide';
    story?: {
        chatByKey?: (key: string) => ChatRow | undefined;
        summary?: SummaryIndex;
    };
}
export type CompilePlanDeps = Omit<CompileEvidenceDeps, 'vectorize' | 'ready'>;
export declare function emptyEvidence(): EvidencePack;
export declare function itemOf(slot: EvidenceSlot, hit: MemoryHit, full: string, ambient: boolean, inline?: boolean, label?: string): EvidenceItem;
export declare function compilePlan(plan: ContextPlan, deps: CompilePlanDeps): EvidencePack;
export declare function compileEvidence(input: {
    text: string;
    before?: string;
}, deps: CompileEvidenceDeps): Promise<{
    plan: ContextPlan;
    pack: EvidencePack;
}>;
export declare function appendAmbient(pack: EvidencePack, plan: ContextPlan, ambient: MemoryHit[], maxItems?: number): EvidencePack;
