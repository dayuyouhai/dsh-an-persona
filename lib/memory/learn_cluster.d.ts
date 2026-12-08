import type { KnowledgeEntry } from '../core/learn.js';
import type { VectorIndex } from './vector/store.js';
export interface LearnCluster {
    ids: string[];
    score: number;
}
export declare function clusterKnowledge(entries: KnowledgeEntry[], index: VectorIndex | undefined): LearnCluster[];
