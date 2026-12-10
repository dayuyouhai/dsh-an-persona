import { type Embedder } from '../memory/vector/embedder.js';
import { type VectorSourcePoint, type VectorSourceResolver } from '../memory/vector/source.js';
export declare function customDirFor(stateDir: string): string;
export declare function createSourceResolver(stateDir: string, releasedRoot: string): VectorSourceResolver;
export declare function embedderForSource(point: VectorSourcePoint, opts: {
    stateDir: string;
    releasedRoot: string;
    fetchImpl?: typeof fetch;
}): Embedder;
export declare function listVectorSourceRows(stateDir: string, resolver: VectorSourceResolver): {
    sourceId: string;
    label: string;
    dim: number;
    available: boolean;
    reason?: string;
}[];
