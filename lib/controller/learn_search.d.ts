import { type LearnSourceFailureKind } from '../core/learn.js';
import type { InferPort } from '../llm/gateway.js';
import type { LearnTrace } from './learn_distill.js';
export interface SearchHit {
    title: string;
    url: string;
    snippet?: string;
    quote?: string;
    publishedAt?: string;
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
    kind: LearnSourceFailureKind;
    model?: string;
};
export type LearnSearchPort = (query: string) => Promise<SearchOutcome>;
export declare const MAX_SEARCH_CONTENT = 20000;
export declare function normalizeSearchHits(raw: unknown): SearchHit[];
export interface RoutedSearchDeps {
    infer: InferPort;
    trace?: (trace: LearnTrace) => void;
}
export declare function createRoutedSearchPort(deps: RoutedSearchDeps): LearnSearchPort;
