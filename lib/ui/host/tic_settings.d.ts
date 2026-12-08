import type { SettingsStore } from '../../core/settings.js';
import { type TicSettings } from '../../core/tic.js';
export interface TicSettingsStore {
    current(): TicSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: TicSettings;
    };
}
export declare function createTicSettingsStore(deps: {
    settings: SettingsStore;
}): TicSettingsStore;
