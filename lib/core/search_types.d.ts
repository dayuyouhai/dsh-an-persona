export type SearchFailureKind = 'miss' | 'unavailable' | 'config' | 'contract';
export interface SearchHit {
    title: string;
    url: string;
    snippet?: string;
    quote?: string;
    publishedAt?: string;
    site?: string;
}
export type SearchOutcome = {
    ok: true;
    hits: SearchHit[];
    content?: string;
    model: string;
} | {
    ok: false;
    code: string;
    message: string;
    kind: SearchFailureKind;
    model?: string;
};
export type SearchOnceResult = {
    ok: true;
    query: string;
    outcome: Extract<SearchOutcome, {
        ok: true;
    }>;
} | {
    ok: false;
    code: 'privacy' | 'budget' | 'no-search' | 'search-failed';
    message?: string;
};
export interface WebItem {
    title: string;
    url: string;
    snippet?: string;
    quote?: string;
    handle: string;
    publishedAt?: string;
    site?: string;
}
export interface WebPack {
    query: string;
    model: string;
    status: 'ok' | 'empty';
    items: WebItem[];
}
export declare function webPackOf(query: string, outcome: Extract<SearchOutcome, {
    ok: true;
}>): WebPack;
