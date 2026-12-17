import type { InferPort } from '../llm/gateway.js';
import { block } from '../llm/prompt_blocks.js';
import { type ConsolidationFailure } from './consolidation_verdict.js';
import type { ConsolidationTurn } from './consolidation_spans.js';
export interface ConsolidationModelInput {
    infer: InferPort;
    scope?: string;
    turns: ConsolidationTurn[];
    system: string;
    blocks: ReturnType<typeof block>[];
}
export type ConsolidationModelResult = {
    ok: true;
    text: string;
    system: string;
    user: string;
} | {
    ok: false;
    failure: ConsolidationFailure;
    reason: string;
    system: string;
    user: string;
};
export declare function runConsolidationModel(input: ConsolidationModelInput): Promise<ConsolidationModelResult>;
