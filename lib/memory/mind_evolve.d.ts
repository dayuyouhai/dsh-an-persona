import { type MindEntry } from './mind.js';
export type MindMove = {
    move: 'derive';
    text: string;
    why?: string;
} | {
    move: 'converge';
    text: string;
    kind: 'thread' | 'stance';
    why: string;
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
    rejected?: 'stale' | 'empty' | 'duplicate' | 'kind-mismatch' | 'missing-why';
}
export declare function applyMindMove(entries: MindEntry[], headId: string, move: MindMove, now: string): MindMoveOutcome;
