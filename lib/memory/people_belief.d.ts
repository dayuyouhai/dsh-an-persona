export declare const MAX_IMPRESSIONS = 40;
export declare const MAX_TERMS = 20;
export declare const SALIENCE_FLOOR = 0.5;
export declare const PENDING_TTL_DAYS = 90;
export type ImpressionKind = 'pattern' | 'behavior' | 'habit' | 'schedule' | 'preference' | 'dislike' | 'boundary' | 'pending' | 'fact';
export declare const IMPRESSION_KINDS: readonly ImpressionKind[];
export declare const DRAFT_IMPRESSION_KINDS: readonly ImpressionKind[];
export interface FactQuote {
    chatId: string;
    quote: string;
    at: string;
}
export interface FactAuditView {
    status: 'pending' | 'active' | 'rejected' | 'disputed' | 'superseded';
    claim: string;
    evidence: string;
    verifier: string;
    verifiedAt: string;
}
export interface Impression {
    id: string;
    kind: ImpressionKind;
    text: string;
    why: string;
    basedOn: string[];
    weight: number;
    hits: number;
    firstAt: string;
    lastAt: string;
    quotes?: FactQuote[];
    audit?: FactAuditView;
    closed?: boolean;
    dueAt?: string;
    remindedAt?: string;
    remindCount?: number;
    lastRemindAt?: string;
    supersededBy?: string;
    forgottenAt?: string;
    evidence?: string[];
}
export type TermSide = 'owner' | 'self' | 'selfref';
export interface TermEntry {
    id: string;
    text: string;
    side: TermSide;
    why: string;
    basedOn: string[];
    hits: number;
    firstAt: string;
    lastAt: string;
    supersededBy?: string;
    supersededAt?: string;
}
export declare const round2: (value: number) => number;
export declare function impressionId(kind: string, text: string): string;
export declare function termId(text: string, side?: TermSide): string;
export declare function clampWeight(value: unknown): number;
export declare function salienceOf(item: Impression, now?: number): number;
export declare function activeImpressions(list: Impression[], now?: number): Impression[];
export declare function judgmentImpressions(list: Impression[], now?: number): Impression[];
export declare function isOpenPending(item: Impression, now?: number): boolean;
export declare function closeImpressions(list: Impression[], ids: string[], now?: string): Impression[];
export declare function briefImpression(list: Impression[], now?: number): Impression | undefined;
export declare function termsOf(card: {
    terms: TermEntry[];
}): string[];
export declare function selfTermsOf(card: {
    selfTerms: TermEntry[];
}): string[];
export declare function selfRefsOf(card: {
    selfRefs?: TermEntry[];
}): string[];
export declare function mergeTerm(list: TermEntry[], input: {
    text: string;
    why: string;
    replaces?: string;
}, basedOn: string[], now?: string, side?: TermSide): TermEntry[];
export declare function cancelTerms(list: TermEntry[], texts: string[]): {
    list: TermEntry[];
    hits: number;
};
export declare function countTermUse(list: TermEntry[], said: string, now?: string): {
    list: TermEntry[];
    hits: number;
};
export declare function normalizeTerms(input: unknown, side?: TermSide): TermEntry[];
