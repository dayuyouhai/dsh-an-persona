export type SearchMode = 'lexical' | 'hybrid' | 'vector';
export declare const SEARCH_MODES: readonly SearchMode[];
export declare const AUTO_SEARCH_MODE: SearchMode;
export declare function normalizeSearchMode(_raw: unknown): SearchMode;
