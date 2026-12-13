import type { FactGateInput, FactGateResult } from './pipeline_types.js';
export interface FactJudgeRow {
    quote: string;
    claim: string;
}
export interface FactJudgeVerdict {
    verdict: 'supported' | 'unsupported' | 'contradicted';
}
export interface MomentFactGateDeps {
    ready?: () => boolean;
    check?: (rows: ReadonlyArray<FactJudgeRow>) => Promise<ReadonlyArray<FactJudgeVerdict> | {
        error: string;
    }>;
}
export declare function createMomentFactGate(deps: MomentFactGateDeps): (input: FactGateInput) => Promise<FactGateResult>;
