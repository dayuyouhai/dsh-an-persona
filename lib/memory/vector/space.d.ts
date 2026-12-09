export declare const DEFAULT_VECTOR_MODEL = "bge-small-zh-v1.5/q8";
export declare let VECTOR_DIM: number;
export declare let VECTOR_MODEL: string;
export declare function setVectorSpace(input: {
    dim: number;
    model?: string;
}): void;
export declare function resetVectorSpace(): void;
export declare function vectorSpaceOfDir(dir: string): {
    dim: number;
    model: string;
} | undefined;
