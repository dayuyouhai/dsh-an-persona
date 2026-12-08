import { type FactQuote, type Impression, type ImpressionKind } from './people_belief.js';
export declare function nearVerbatim(left: string, right: string): boolean;
export interface ImpressionMergeResult {
    list: Impression[];
    touched: boolean;
    evicted: number;
    merged?: number;
}
export declare function mergeImpressionDetailed(list: Impression[], input: {
    kind: ImpressionKind;
    text: string;
    why: string;
    weight?: number;
    replaces?: string;
    quotes?: FactQuote[];
}, basedOn: string[], now?: string): ImpressionMergeResult;
export declare function mergeImpression(list: Impression[], input: {
    kind: ImpressionKind;
    text: string;
    why: string;
    weight?: number;
    replaces?: string;
    quotes?: FactQuote[];
}, basedOn: string[], now?: string): Impression[];
export declare function mergeJudgmentGroup(list: Impression[], keepId: string, mergeIds: string[]): ImpressionMergeResult;
export declare function mergeImpressions(list: Impression[], inputs: Array<{
    kind: ImpressionKind;
    text: string;
    why: string;
    weight?: number;
    replaces?: string;
    quotes?: FactQuote[];
}>, basedOn: string[]): {
    list: Impression[];
    notes: string[];
};
