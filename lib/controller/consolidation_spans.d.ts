import type { HistoryTurn } from '../llm/contract.js';
export type ConsolidationTurn = HistoryTurn & {
    id?: string;
};
