import { type MindEntry } from './mind.js';
export type MindMove = {
    move: 'derive';
    text: string;
    why?: string;
    questions?: string[];
    counter?: string;
} | {
    move: 'converge';
    text: string;
    kind: 'thread' | 'stance';
    why: string;
    counter?: string;
    questions?: string[];
} | {
    move: 'settle';
    note: string;
} | {
    move: 'rest';
};
export type MindMoveResult = 'derived' | 'converged' | 'settled' | 'rest';
export interface MindMoveOutcome {
    entries: MindEntry[];
    applied: MindMoveResult;
    id?: string;
    rejected?: 'stale' | 'empty' | 'duplicate' | 'kind-mismatch' | 'missing-why' | 'missing-counter' | 'missing-questions';
}
export declare function cleanQuestions(value: unknown): string[];
export declare function applyMindMove(entries: MindEntry[], headId: string, move: MindMove, now: string): MindMoveOutcome;
