import type { InferPort } from '../llm/gateway.js';
import type { InferModelRole } from '../llm/purposes.js';
import type { KnowledgeDraft, LearnSkipKind } from '../core/learn.js';
import { type LearnContext, type LearnMaterialView } from './learn_prompt.js';
import { type ParseDistilledOptions } from './learn_parse.js';
export type DistillOutcome = {
    kind: 'keep';
    draft: KnowledgeDraft;
    answered?: string[];
    newQuestions?: string[];
    raw: string;
    model?: string;
} | {
    kind: 'skip';
    skipKind: LearnSkipKind;
    why: string;
    raw: string;
    model?: string;
} | {
    kind: 'error';
    code: string;
    message: string;
    raw?: string;
};
export interface LearnTrace {
    material: string;
    system: string;
    user: string;
    raw: string;
    reasoning: string;
    ms: number;
    model?: string;
}
export declare function distillMaterial(infer: InferPort, scope: string, material: LearnMaterialView, onTrace?: (trace: LearnTrace) => void, context?: LearnContext, model?: InferModelRole, options?: ParseDistilledOptions): Promise<DistillOutcome>;
