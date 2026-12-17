import type { FactViewEntry } from './fact_view.js';
import type { FactQuote } from './fact_quote.js';
export type CardSource = 'self' | 'claim';
export interface CardEvidence {
    chatId: string;
    quote: string;
    at: string;
    role: 'user' | 'persona' | 'unknown';
    relation: 'primary' | 'later' | 'replay';
}
export interface AnswerCard {
    id: string;
    source: CardSource;
    key: string;
    slot: string;
    label: string;
    answer: string;
    state: 'confirmed' | 'active' | 'said' | 'searched';
    sourceLevel: string;
    recordedAt: string;
    updatedAt: string;
    labels: string[];
    primary?: CardEvidence;
    evidence: CardEvidence[];
    later: CardEvidence[];
    replays: CardEvidence[];
    unresolved: string[];
    legacyQuotes: string[];
}
export interface CardRef {
    id: string;
    source: CardSource;
    label: string;
    primaryChatId: string;
    evidenceChatIds: string[];
}
export interface CardChat {
    role?: string;
    text?: string;
    at?: string;
}
export type ChatLookup = (id: string) => CardChat | undefined;
type LabelsFor = (key: string) => string[];
export declare function answerCardStateRank(card: AnswerCard): number;
export declare function normalizeCardBare(value: string): string;
export declare function buildSelfCards(current: Record<string, {
    value: string;
    at: string;
    label?: string;
    source?: string;
    basedOn?: string[];
}>, labelsFor?: LabelsFor, chatById?: ChatLookup): AnswerCard[];
export declare function buildClaimCards(claims: FactViewEntry[], labelsFor?: LabelsFor, chatById?: ChatLookup): AnswerCard[];
export declare function cardById(cards: readonly AnswerCard[]): Map<string, AnswerCard>;
export declare function cardTextOf(card: AnswerCard): string;
export declare function cardRefOf(card: AnswerCard): CardRef;
export declare function scoreAnswerCards(query: string, cards: readonly AnswerCard[]): Array<{
    card: AnswerCard;
    score: number;
}>;
export declare function searchAnswerCards(query: string, cards: readonly AnswerCard[], limit: number): AnswerCard[];
export declare function evidenceQuotesOf(card: AnswerCard): FactQuote[];
export {};
