export declare function aliveTokens(tokens: string[], dfOf: (token: string) => number): string[];
export declare function overlapScore(body: string, tokens: string[]): number;
export declare function orderByOverlap<T>(rows: T[], tokens: string[], textOf: (row: T) => string): T[];
export interface TokenWeight {
    token: string;
    idf: number;
}
export declare function weightsOf(tokens: string[], total: number, dfOf: (token: string) => number): TokenWeight[];
export declare function weightedOverlap(body: string, weights: TokenWeight[]): number;
export declare function orderByWeighted<T>(rows: T[], weights: TokenWeight[], textOf: (row: T) => string): T[];
