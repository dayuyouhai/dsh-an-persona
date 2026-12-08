import type { SettingsStore } from '../../core/settings.js';
export interface ControlSettings {
    disabled: string[];
}
export declare function resolveControlSettings(raw: unknown): ControlSettings;
export interface ControlSettingsApi {
    current(): ControlSettings;
    enabled(id: string): boolean;
    setEnabled(id: string, enabled: boolean): {
        ok: boolean;
        error?: string;
    };
}
export declare function createControlSettings(store: SettingsStore): ControlSettingsApi;
