import type { ModelCapabilitySnapshot } from '../core/model_capability.js';
export interface ModelCapabilityProbe {
    current(): Promise<ModelCapabilitySnapshot | undefined>;
    forModel(provider?: string, model?: string): Promise<ModelCapabilitySnapshot | undefined>;
    supportsImage(): Promise<boolean | undefined>;
    clear(): void;
}
export declare function createModelCapabilityProbe(llm: unknown, resolveModel: () => {
    provider?: string;
    model?: string;
} | undefined, settingsVersion?: () => number): ModelCapabilityProbe;
