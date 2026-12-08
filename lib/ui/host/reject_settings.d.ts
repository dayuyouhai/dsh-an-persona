import { type RejectSettings } from '../../config/reject.js';
import type { SettingsStore } from '../../core/settings.js';
export interface RejectSettingsStore {
    current(): RejectSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: RejectSettings;
    };
}
export declare function createRejectSettingsStore(options: {
    settings: SettingsStore;
    fallback?: RejectSettings;
}): RejectSettingsStore;
