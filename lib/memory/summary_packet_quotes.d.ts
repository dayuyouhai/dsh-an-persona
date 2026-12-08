import type { ChatRow } from './lookup_kernel.js';
export interface SummaryChat {
    id: string;
    at: string;
    role: 'user' | 'persona';
    text: string;
}
export declare function compareAt(left: {
    at: string;
    id: string;
}, right: {
    at: string;
    id: string;
}): number;
export declare function mergeChats(rows: ChatRow[]): SummaryChat[];
export declare function needsOf(query: string): string[];
export declare function matchesText(text: string, needles: string[]): boolean;
export declare function selectQuotes(rows: SummaryChat[], query: string, max: number, sessions: {
    from: string;
    to: string;
}[]): SummaryChat[];
