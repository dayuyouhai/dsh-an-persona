export type LearnMergeDecision = 'keep';
export declare const LEARN_MERGE: {
    readonly minCluster: 2;
    readonly maxCluster: 6;
    readonly similarity: 0.86;
    readonly intervalMs: number;
};
export interface LearnMergeFields {
    title?: string;
    content?: string;
    insight?: string;
    idea?: string;
    usage?: string;
    tags?: string[];
}
export interface LearnMergeAudit {
    batchId: string;
    at: string;
    decision: LearnMergeDecision;
    refs: string[];
    keep?: string;
    note: string;
}
export interface LearnMergeState {
    lastRunAt?: string;
    lastCount?: number;
    cursor?: string;
    recent?: LearnMergeAudit[];
}
