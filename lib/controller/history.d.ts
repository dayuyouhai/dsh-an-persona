import type { HistoryTurn } from '../llm/contract.js';
import { type AttachmentLike } from '../memory/vector/entries.js';
export interface HistorySource {
    recent(limit: number): Array<{
        at: string;
        role: 'user' | 'persona';
        text: string;
        why?: string;
        src?: 'wake';
        attachments?: AttachmentLike[];
    }>;
}
export declare function readHistoryTurns(source: HistorySource, limit: number): HistoryTurn[];
export declare function sessionStartOf(history: ReadonlyArray<HistoryTurn>, gapMs: number): string | undefined;
export declare function lastMeaningfulUserText(history: ReadonlyArray<HistoryTurn>): string | undefined;
