import type { KnowledgeDraft, LearnSkipKind } from '../core/learn.js';
export type DistillParse = {
    kind: 'keep';
    draft: KnowledgeDraft;
} | {
    kind: 'skip';
    skipKind: LearnSkipKind;
    why: string;
} | {
    kind: 'bad';
    message: string;
};
export declare function parseDistilled(raw: string): DistillParse;
