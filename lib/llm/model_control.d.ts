import type { ModelLock, ModelSettingsStore } from '../config/model_settings.js';
import type { SettingsStore } from '../core/settings.js';
import type { PluginContext } from '../core/types.js';
import type { ModelCatalogSnapshot } from '../core/model_catalog.js';
export interface ModelControl {
    modelSettings: ModelSettingsStore;
    modelCatalog: () => Promise<ModelCatalogSnapshot>;
    searchModel: () => ModelLock | undefined;
    searchModelMode: () => 'follow' | 'custom';
    officialSearchEnabled: () => boolean;
    searchTarget: () => ModelLock | undefined;
    panel: {
        modelSettings: ModelSettingsStore;
        modelCatalog: () => Promise<ModelCatalogSnapshot>;
    };
    reasoner: {
        resolveModelOverride: () => ModelLock | undefined;
        resolveReasoningEffort: (target: ModelLock) => Promise<string | undefined>;
        resolveBrainModelOverride: () => ModelLock | undefined;
        resolveSearchModelMode: () => 'follow' | 'custom';
        capabilityVersion: () => number;
        resolveLocalModel: (selection: {
            provider?: string;
            model?: string;
        }) => boolean | undefined;
        resolveLocalIdleTimeoutMs: () => number | undefined;
    };
}
export declare function createModelControl(ctx: PluginContext, settings: SettingsStore): ModelControl;
