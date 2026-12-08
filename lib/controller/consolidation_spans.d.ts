import type { HistoryTurn } from '../llm/contract.js';
import type { EventDraft } from './consolidation_parse.js';
export type ConsolidationTurn = HistoryTurn & {
    id?: string;
};
export declare function chatIdsByTurn(turns: ConsolidationTurn[]): string[][];
export interface EventSpan {
    at: string;
    from: string;
    to: string;
    turns: number;
    chatIds: string[];
}
export declare function resolveSpans(drafts: EventDraft[], turnEnds: string[], chatTurns: string[][], range: {
    from: string;
    to: string;
}): EventSpan[];
