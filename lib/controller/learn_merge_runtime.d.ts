import { type LearnMergeState } from '../core/learn_merge.js';
import type { KnowledgeStore } from '../memory/knowledge.js';
import type { Ledger } from '../memory/db/ledger.js';
import type { VectorIndex } from '../memory/vector/store.js';
export interface LearnMergeRuntime {
    due(): boolean;
    dueAt(): number | undefined;
    run(): Promise<'ran' | 'skipped'>;
    status(): LearnMergeState;
}
export interface LearnMergeWiringDeps {
    knowledge: KnowledgeStore;
    ledger: Ledger;
    index: () => VectorIndex | undefined;
    now?: () => number;
    trace?: (line: string) => void;
}
export declare function createLearnMergeRuntime(deps: LearnMergeWiringDeps): LearnMergeRuntime;
