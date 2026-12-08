import type { InferPort } from '../llm/gateway.js';
export interface SearchHit {
    title: string;
    url: string;
    snippet?: string;
    publishedAt?: string;
}
export type SearchOutcome = {
    ok: true;
    hits: SearchHit[];
    content?: string;
} | {
    ok: false;
    code: string;
    message: string;
};
export type LearnSearchPort = (query: string) => Promise<SearchOutcome>;
export declare const MAX_SEARCH_CONTENT = 20000;
export interface HostSearchOptions {
    raw?: boolean;
}
export declare function normalizeSearchHits(raw: unknown): SearchHit[];
export declare function createHostSearchPort(get: (name: string) => unknown, options?: HostSearchOptions): LearnSearchPort;
export interface RoutedSearchDeps {
    infer: InferPort;
}
export declare function createRoutedSearchPort(deps: RoutedSearchDeps): LearnSearchPort;
