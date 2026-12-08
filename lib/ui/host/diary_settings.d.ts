import { type DiarySettings } from '../../config/schema.js';
import type { SettingsStore } from '../../core/settings.js';
export interface DiarySettingsStore {
    current(): DiarySettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: DiarySettings;
    };
}
export declare function createDiarySettingsStore(options: {
    settings: SettingsStore;
    fallback: DiarySettings;
}): DiarySettingsStore;
