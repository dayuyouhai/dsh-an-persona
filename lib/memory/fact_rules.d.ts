export declare function cnNumber(raw: string): string;
export declare function canonicalize(text: string): string;
export declare function dateTokens(text: string, canonical?: boolean): string[];
export declare function evidenceInQuote(evidence: string, quote: string): boolean;
export type TimeAnchorKind = 'none' | 'past' | 'range' | 'from';
export interface TimeAnchor {
    from: string;
    to: string;
    kind: TimeAnchorKind;
}
export declare function timeAnchor(evidence: string, quoteAt: string): TimeAnchor;
export declare function windowOverlap(left: {
    from: string;
    to: string;
}, right: {
    from: string;
    to: string;
}): boolean;
export declare function dayBefore(date: string): string;
