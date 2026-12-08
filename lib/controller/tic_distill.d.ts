import type { InferPort } from '../llm/gateway.js';
import { type PromptBlock } from '../llm/prompt_blocks.js';
import type { TicDraft } from '../core/tic.js';
import type { LearnTrace } from './learn_distill.js';
import type { LearnMaterialView } from './learn_prompt.js';
export declare const MAX_TIC_MATERIAL_CHARS = 20000;
export declare const MAX_TIC_DRAFTS = 5;
export declare const TIC_SYSTEM: string;
export interface TicDistillContext {
    existing?: string[];
}
export type TicDistillOutcome = {
    kind: 'keep';
    drafts: TicDraft[];
    raw: string;
    model?: string;
} | {
    kind: 'skip';
    why: string;
    raw: string;
    model?: string;
} | {
    kind: 'error';
    code: string;
    message: string;
    raw?: string;
};
export declare function parseTicDistilled(raw: string): TicDistillOutcome;
export interface TicPrompt {
    system: string;
    blocks: PromptBlock[];
}
export declare function buildTicPrompt(material: LearnMaterialView, voice: string | undefined, context?: TicDistillContext): TicPrompt;
export declare function distillTic(infer: InferPort, scope: string, material: LearnMaterialView, voice: string | undefined, context?: TicDistillContext, onTrace?: (trace: LearnTrace) => void): Promise<TicDistillOutcome>;
