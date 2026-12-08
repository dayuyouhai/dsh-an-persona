import type { InferPort } from '../llm/gateway.js';
import type { PeopleRuntime } from '../memory/people_runtime.js';
export interface JudgmentMergeDeps {
    people: Pick<PeopleRuntime, 'judgmentItems' | 'mergeJudgments'>;
    infer: InferPort;
    note: (...messages: string[]) => void;
    cooldownMs?: number;
    now?: () => number;
}
export interface JudgmentMergeResult {
    merged: number;
    groups: number;
    reason?: string;
}
export interface JudgmentMerger {
    afterBatch(scope: string, info: {
        added: number;
    }): Promise<void>;
    now(): Promise<JudgmentMergeResult>;
}
export declare function createJudgmentMerger(deps: JudgmentMergeDeps): JudgmentMerger;
