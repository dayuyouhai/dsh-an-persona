import { type VectorDiskFiles } from '../model_files.js';
import { type VectorStatus } from './embedder_runtime.js';
export { VECTOR_DIM, probeRuntime, statusOf } from './embedder_runtime.js';
export type { RuntimeProbe, RuntimeProbeInput, VectorState, VectorStatus } from './embedder_runtime.js';
export interface Embedder {
    embed(text: string): Promise<Float32Array | undefined>;
    status(): VectorStatus;
    warmup(): Promise<VectorStatus>;
    dispose(): Promise<void>;
}
export interface EmbedOptions {
    dir?: string;
    dim?: number;
    pooling?: 'cls' | 'mean';
    files?: VectorDiskFiles;
}
export declare function createInlineEmbedder(options?: EmbedOptions): Embedder;
export declare function createEmbedder(options?: EmbedOptions): Embedder;
