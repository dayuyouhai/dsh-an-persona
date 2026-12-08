import type { SettingsStore } from '../../core/settings.js';
import { type DriftSettings } from '../../memory/drift.js';
export interface DriftSettingsStore {
    current(): DriftSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: DriftSettings;
    };
}
export declare function createDriftSettingsStore(deps: {
    settings: SettingsStore;
}): DriftSettingsStore;
