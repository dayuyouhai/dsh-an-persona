import type { SettingsStore } from '../../core/settings.js';
import { type LearnAutoSettings } from '../../core/learn_auto.js';
export interface LearnAutoSettingsStore {
    current(): LearnAutoSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: LearnAutoSettings;
    };
}
export declare function createLearnAutoSettingsStore(options: {
    settings: SettingsStore;
    fallback?: LearnAutoSettings;
}): LearnAutoSettingsStore;
