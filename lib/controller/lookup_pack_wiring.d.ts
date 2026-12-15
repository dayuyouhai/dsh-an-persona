import type { ContextPlan } from '../memory/context_plan.js';
import { type CompilePlanDeps, type EvidencePack } from '../memory/evidence_pack.js';
import type { LookupRequest, MemoryHit } from '../memory/lookup.js';
import type { RecallStore } from '../memory/recall_store.js';
import type { Embedder } from '../memory/vector/embedder.js';
export interface LookupPackWiringDeps {
    lookup: (request: LookupRequest) => MemoryHit[];
    embedder: () => Pick<Embedder, 'status' | 'embed'>;
    story?: CompilePlanDeps['story'];
    recallStore: Pick<RecallStore, 'state' | 'save' | 'note'>;
    evidenceMax?: () => number;
}
export interface LookupPackWiring {
    lookupPack: (plan: ContextPlan) => Promise<EvidencePack>;
    lookupMax: () => number;
    recallUsage: (surfaced: string[], used: string[] | undefined) => void;
}
export declare function createLookupPackWiring(deps: LookupPackWiringDeps): LookupPackWiring;
