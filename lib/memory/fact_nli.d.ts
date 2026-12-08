import { modelDir } from './vector/embedder_runtime.js';
export { modelDir as factModelDir };
export declare const FACT_FILE: {
    readonly model: "fact_model.onnx";
    readonly modelAlt: "fact_model_quantized.onnx";
    readonly config: "fact_config.json";
    readonly tokenizer: "fact_tokenizer.json";
    readonly tokenizerConfig: "fact_tokenizer_config.json";
    readonly labelMapping: "fact_label_mapping.json";
};
export type FactNliState = 'idle' | 'ready' | 'missing-runtime' | 'missing-model' | 'error';
export interface FactNliStatus {
    state: FactNliState;
    reason?: string;
    model?: string;
    labels?: string[];
}
export interface FactNliVerdict {
    verdict: 'supported' | 'contradicted' | 'unsupported';
    evidence: string;
    label: string;
    confidence: number;
    scores?: number[];
    margin?: number;
}
export interface FactNliRow {
    quote: string;
    claim: string;
}
export interface FactNliJudge {
    status(): FactNliStatus;
    judge(rows: FactNliRow[], threshold: number): Promise<FactNliVerdict[] | {
        error: string;
    }>;
    reload(): Promise<FactNliStatus>;
    dispose(): Promise<void>;
}
export declare function probeFactModel(input?: {
    dir?: string;
    exists?: (path: string) => boolean;
    resolve?: (name: string) => string | undefined;
}): {
    ok: true;
    modelFile: string;
    ortPath: string;
    tokPath: string;
} | {
    ok: false;
    state: 'missing-model' | 'missing-runtime';
    reason: string;
};
export declare function labelKind(label: string): FactNliVerdict['verdict'];
export declare function alignSpeakerForNli(quote: string): string;
export declare function neutralizeThirdPerson(text: string): string;
export declare function createFactNliJudge(options?: {
    dir?: string;
}): FactNliJudge;
