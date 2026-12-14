import type { SettingsStore } from '../core/settings.js';
export interface ModelLock {
    provider: string;
    model: string;
}
export interface CapabilityModelSettings {
    mode: 'follow' | 'custom';
    provider: string;
    model: string;
}
export interface SearchModelSettings {
    mode: 'follow' | 'custom';
    provider: string;
    model: string;
    official: boolean;
}
export interface SearchSourceSettings {
    provider: string;
    url: string;
    key: string;
}
export type FactCheckMode = 'off' | 'local';
export interface FactCheckSettings {
    mode: FactCheckMode;
    threshold: number;
}
export interface ModelSettings {
    locked: ModelLock | null;
    reasoningEffort: string;
    localModels?: ModelLock[];
    localIdleTimeoutSeconds?: number;
    searchModel?: SearchModelSettings;
    searchSources?: SearchSourceSettings[];
    brainModel?: CapabilityModelSettings;
    factCheck: FactCheckSettings;
}
export declare const MAX_REASONING_EFFORT_LENGTH = 40;
export declare const LOCAL_IDLE_TIMEOUT_SECONDS: {
    readonly min: 30;
    readonly max: 1800;
    readonly def: 90;
};
export declare const MODEL_DEFAULTS: ModelSettings;
export declare function resolveModelSettings(raw: unknown): ModelSettings;
export declare function resolveSearchModelTarget(settings: ModelSettings): ModelLock | undefined;
export declare function resolveOfficialSearchEnabled(settings: ModelSettings): boolean;
export declare function resolveSearchSource(settings: ModelSettings, provider: string): SearchSourceSettings | undefined;
export declare function resolveBrainModelTarget(settings: ModelSettings): ModelLock | undefined;
export interface ModelSettingsStore {
    current(): ModelSettings;
    version?: () => number;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: ModelSettings;
    };
}
export declare function createModelSettingsStore(options: {
    settings: SettingsStore;
    fallback?: ModelSettings;
    onSave?: (settings: ModelSettings) => void;
}): ModelSettingsStore;
