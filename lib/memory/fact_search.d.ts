import type { FactViewEntry } from './fact_view.js';
import type { FactQuote } from './people_belief.js';
import { type AnswerCard, type ChatLookup } from './answer_card.js';
export interface FactSearchHit {
    source: 'self' | 'claim';
    id: string;
    key: string;
    text: string;
    at: string;
    primary?: FactQuote;
    evidence: FactQuote[];
    card: AnswerCard;
    score: number;
    labels: string[];
}
type LabelsFor = (key: string) => string[];
export declare function searchSelfFacts(input: {
    query: string;
    limit: number;
    current: Record<string, {
        value: string;
        at: string;
        label?: string;
        source?: string;
        basedOn?: string[];
    }>;
    labelsFor?: LabelsFor;
    chatById?: ChatLookup;
}): FactSearchHit[];
export declare function searchClaimFacts(input: {
    query: string;
    limit: number;
    claims: FactViewEntry[];
    labelsFor?: LabelsFor;
    chatById?: ChatLookup;
}): FactSearchHit[];
export {};
