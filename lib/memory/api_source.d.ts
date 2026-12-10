import type { Embedder } from './vector/embedder.js';
export interface ApiSourceInput {
    name: string;
    baseUrl: string;
    model: string;
    key?: string;
    apiKeyEnv?: string;
}
export interface ApiSourceRecord {
    slug: string;
    name: string;
    baseUrl: string;
    model: string;
    apiKeyEnv?: string;
    dim: number;
    probe: {
        state: 'ok' | 'failed' | 'pending';
        dim: number;
        reason?: string;
        at?: string;
    };
    createdAt: string;
    updatedAt: string;
}
export interface ApiSourceView {
    slug: string;
    name: string;
    baseUrl: string;
    model: string;
    keyRef?: string;
    dim: number;
    probeState: 'ok' | 'failed' | 'pending';
    probeReason?: string;
    hasKey: boolean;
}
export declare function slugOf(input: {
    name: string;
    baseUrl: string;
}): string;
export declare function listApiSources(stateDir: string): ApiSourceView[];
export declare function findApiSource(stateDir: string, slug: string): ApiSourceView | undefined;
export declare function getApiKey(stateDir: string, slug: string): string | undefined;
export declare function setApiKey(stateDir: string, slug: string, key: string): void;
export declare function deleteApiSource(stateDir: string, slug: string): boolean;
export interface ProbeResult {
    ok: boolean;
    dim: number;
    reason?: string;
}
export declare function resolveKeyRef(name: string | undefined): string | undefined;
export declare function probeApiSource(baseUrl: string, model: string, key: string | undefined, fetchImpl?: typeof fetch): Promise<ProbeResult>;
export declare function saveApiSource(stateDir: string, input: ApiSourceInput, fetchImpl?: typeof fetch): Promise<ApiSourceView>;
export declare function reProbeApiSource(stateDir: string, slug: string, fetchImpl?: typeof fetch): Promise<ApiSourceView | undefined>;
export declare function createApiEmbedder(baseUrl: string, model: string, dim: number, key: string | undefined, fetchImpl?: typeof fetch): Embedder;
