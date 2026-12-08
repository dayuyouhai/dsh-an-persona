import { type VectorStatus } from './embedder_runtime.js';
export { VECTOR_DIM, probeRuntime, statusOf } from './embedder_runtime.js';
export type { RuntimeProbe, RuntimeProbeInput, VectorState, VectorStatus } from './embedder_runtime.js';
export interface Embedder {
    embed(text: string): Promise<Float32Array | undefined>;
    status(): VectorStatus;
    warmup(): Promise<VectorStatus>;
    dispose(): Promise<void>;
}
export declare function createInlineEmbedder(): Embedder;
export declare function createEmbedder(): Embedder;
