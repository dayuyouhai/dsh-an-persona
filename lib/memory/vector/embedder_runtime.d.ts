import { PACKAGE_ROOT } from '../../core/paths.js';
export { PACKAGE_ROOT };
export { modelDir, modelFile } from '../model_paths.js';
export declare const VECTOR_DIM = 512;
export declare const WASM_THREADS = 1;
export type VectorState = 'idle' | 'ready' | 'missing-runtime' | 'missing-model' | 'error';
export interface VectorStatus {
    state: VectorState;
    reason?: string;
    dim: number;
}
export interface OrtTensor {
    data: Float32Array;
    dims: readonly number[];
}
export interface OrtSession {
    inputNames: readonly string[];
    outputNames: readonly string[];
    run(feeds: Record<string, unknown>): Promise<Record<string, OrtTensor>>;
    release?(): Promise<void>;
}
export interface OrtModule {
    env: {
        wasm: {
            wasmBinary?: Uint8Array;
            numThreads?: number;
        };
        logLevel?: string;
    };
    Tensor: new (type: string, data: BigInt64Array, dims: number[]) => unknown;
    InferenceSession: {
        create(buffer: Uint8Array, options?: unknown): Promise<OrtSession>;
    };
}
export interface TokenizerEncoding {
    ids: number[];
    attention_mask: number[];
    token_type_ids?: number[];
}
export interface TokenizerInstance {
    encode(text: string, options?: {
        text_pair?: string;
        return_token_type_ids?: boolean;
        add_special_tokens?: boolean;
    }): TokenizerEncoding;
}
export interface TokenizerModule {
    Tokenizer: new (tokenizerJson: unknown, config: unknown) => TokenizerInstance;
}
export declare function preferOrtNodeEsm(resolved: string, exists: (path: string) => boolean): string;
export declare function resolvePackage(name: string): string | undefined;
export interface RuntimeProbeInput {
    modelFile: string;
    exists(path: string): boolean;
    resolve(name: string): string | undefined;
}
export type RuntimeProbe = {
    ok: true;
    ortPath: string;
    tokPath: string;
} | {
    ok: false;
    state: 'missing-model' | 'missing-runtime';
    reason: string;
};
export declare function probeRuntime(input: RuntimeProbeInput): RuntimeProbe;
export declare function statusOf(internal: VectorState, reason: string | undefined, probe: RuntimeProbe, dim?: number): VectorStatus;
