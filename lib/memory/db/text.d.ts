export declare function tokenFields(text: string): {
    bg: string;
    ug: string;
};
export declare function bigramField(text: string): string;
export declare function unigramField(text: string): string;
export declare function queryTokens(query: string): string[];
export interface MatchExpression {
    strict: string;
    loose: string;
}
export declare function expressionOf(tokens: string[]): MatchExpression | undefined;
export declare function matchExpression(query: string): MatchExpression | undefined;
export declare function pruneTokens(tokens: string[]): string[];
