export declare const MODEL_KINDS: readonly ["vector", "fact"];
export type ModelKind = (typeof MODEL_KINDS)[number];
export declare function modelsRoot(): string;
export declare function modelDir(): string;
export declare function modelFile(): string;
export declare function customDir(): string;
export declare function downloadsDir(): string;
export declare function modelStateDir(): string;
export declare function packagedVectorRoot(): string;
