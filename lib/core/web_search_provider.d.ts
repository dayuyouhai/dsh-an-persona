export declare const OFFICIAL_SEARCH_PROVIDER = "deepseek-search-api";
interface SearchProviderRef {
    get: () => unknown;
    [key: symbol]: unknown;
}
interface WebConfigLike {
    searchProvider?: SearchProviderRef;
}
export interface WebSearchRuntimeLike {
    config?: WebConfigLike;
    search?: (request: {
        query: string;
        maxResults?: number;
    }) => Promise<unknown>;
}
export declare function currentWebSearchProvider(web: unknown): string | undefined;
export declare function applyOfficialWebSearch(web: unknown, enabled: boolean): {
    ok: boolean;
    provider?: string;
    message?: string;
};
export declare function ensureOfficialWebSearch(web: unknown): {
    ok: true;
    runtime: WebSearchRuntimeLike;
} | {
    ok: false;
    message: string;
};
export {};
