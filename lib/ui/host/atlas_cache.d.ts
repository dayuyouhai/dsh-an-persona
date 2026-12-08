import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
import type { StarfieldView } from './starfield.js';
export type AtlasCacheHit = 'fresh' | 'stale' | 'miss' | 'recompute';
export interface AtlasCacheTiming {
    hit: AtlasCacheHit;
    ms: number;
    ageMs: number;
    bytes: number;
    etag: string;
}
export interface AtlasCacheOptions {
    freshMs?: number;
    staleMs?: number;
    now?: () => number;
    compute?: () => StarfieldView | Promise<StarfieldView>;
    schedule?: (task: () => void) => void;
    onTiming?: (timing: AtlasCacheTiming) => void;
}
export interface AtlasCacheState {
    cachedAt: number | null;
    etag: string;
    computing: boolean;
    lastComputeMs: number;
}
export interface AtlasCacheHandle {
    handle(req: HttpRequestLike, res: HttpResponseLike): void;
    warm(): void;
    state(): AtlasCacheState;
}
export declare function createAtlasCache(deps: PersonaApiDeps, options?: AtlasCacheOptions): AtlasCacheHandle;
export interface AtlasCacheHandleForDeps extends AtlasCacheHandle {
    dispose(): void;
}
export declare function createAtlasCacheFor(deps: PersonaApiDeps, options?: Omit<AtlasCacheOptions, 'compute' | 'onTiming'>): AtlasCacheHandleForDeps;
