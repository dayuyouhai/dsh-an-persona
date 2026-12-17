import type { FactQuote } from './people_belief.js';
export type { FactQuote } from './people_belief.js';
export declare const MAX_FACT_QUOTE_CHARS = 120;
export declare const MAX_CARD_QUOTES = 20;
export declare function normalizeFactQuote(input: {
    chatId?: string;
    quote?: string;
    at?: string;
}): FactQuote | undefined;
export declare function parseFactQuotes(raw: unknown, fallback?: FactQuote): {
    quotes: FactQuote[];
    legacy: string[];
};
export declare function mergeFactQuotes(current: FactQuote[] | undefined, incoming: FactQuote[] | undefined, max?: number): FactQuote[];
export declare function earliestFactQuote(quotes: readonly FactQuote[]): FactQuote | undefined;
