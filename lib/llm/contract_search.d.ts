export interface SearchIntent {
    query: string;
}
export declare function parseSearchIntent(raw: unknown, maxQueryChars: number): SearchIntent | undefined;
