import { type LifeSettings } from '../../config/schema.js';
import type { SettingsStore } from '../../core/settings.js';
export interface LifeSettingsStore {
    current(): LifeSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: LifeSettings;
    };
}
export declare function createLifeSettingsStore(options: {
    settings: SettingsStore;
    fallback: LifeSettings;
}): LifeSettingsStore;
