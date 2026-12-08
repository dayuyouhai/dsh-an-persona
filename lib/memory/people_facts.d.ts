import type { FactAuditView, FactQuote, Impression } from './people_belief.js';
import type { FactViewEntry } from './fact_view.js';
export declare function normalizeQuote(input: {
    chatId?: string;
    quote?: string;
    at?: string;
}): FactQuote | undefined;
export declare function mergeQuotes(current: FactQuote[] | undefined, incoming: FactQuote[] | undefined): FactQuote[];
export declare function factVisible(item: {
    kind: string;
    audit?: {
        status?: string;
    };
}): boolean;
export declare function visibleImpressions(list: Impression[]): Impression[];
export declare function factsOf(list: Impression[]): Impression[];
export declare function factsFromCard(card: {
    impressions: Impression[];
    facts?: FactViewEntry[];
}): Impression[];
export declare function factDisplayText(item: {
    text: string;
    audit?: Pick<FactAuditView, 'status' | 'claim'>;
}): string;
export declare function confirmFacts(list: Impression[], ids: string[], now?: string): Impression[];
export declare function factTextOf(item: {
    text: string;
    quotes?: FactQuote[];
    audit?: Pick<FactAuditView, 'status' | 'claim'>;
}): string;
