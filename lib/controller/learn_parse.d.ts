import type { KnowledgeDraft, LearnSkipKind } from '../core/learn.js';
export type DistillParse = {
    kind: 'keep';
    draft: KnowledgeDraft;
    answered?: string[];
    newQuestions?: string[];
} | {
    kind: 'skip';
    skipKind: LearnSkipKind;
    why: string;
} | {
    kind: 'bad';
    message: string;
    code?: 'unparseable' | 'unsupported-claim';
};
export interface ParseDistilledOptions {
    requireClaims?: boolean;
    sourceCount?: number;
}
export declare function parseDistilled(raw: string, options?: ParseDistilledOptions): DistillParse;
