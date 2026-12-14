import type { LearnSearchPort } from './learn_search.js';
import type { LearnTrace } from './learn_distill.js';
export declare const SEARCH_SOURCE_TIMEOUT_MS = 20000;
export interface SearchSourceEndpoint {
    provider: string;
    url: string;
    key: string;
}
export declare function bridgeSearchEndpoint(raw: string): string | undefined;
export interface BridgeSearchDeps {
    source: () => SearchSourceEndpoint | undefined;
    trace?: (trace: LearnTrace) => void;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
}
export declare function createBridgeSearchPort(deps: BridgeSearchDeps): LearnSearchPort;
export interface BridgeSearchSourceOptions {
    target: () => {
        provider: string;
    } | undefined;
    sources: () => readonly SearchSourceEndpoint[];
    trace?: (trace: LearnTrace) => void;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
}
export declare function createBridgeSearchSource(options: BridgeSearchSourceOptions): {
    port: LearnSearchPort;
    configured: () => boolean;
    provider: () => string;
};
