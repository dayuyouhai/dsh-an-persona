import { type PromptBlock } from '../llm/prompt_blocks.js';
export declare const LEARN_SYSTEM: string;
export declare const MAX_MATERIAL_CHARS = 20000;
export interface LearnContext {
    summary?: string;
    days?: string[];
    recentLearn?: string[];
    life?: string[];
    openQuestions?: string[];
}
export interface LearnMaterialView {
    kind: 'attachment' | 'url' | 'text' | 'search' | 'local';
    name: string;
    text: string;
    url?: string;
    path?: string;
    sourceCount?: number;
    focus?: string;
}
export interface LearnPrompt {
    system: string;
    blocks: PromptBlock[];
}
export declare function buildLearnPrompt(material: LearnMaterialView, context?: LearnContext): LearnPrompt;
