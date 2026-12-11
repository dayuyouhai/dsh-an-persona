export declare const SETTINGS_FILE = "persona-settings.json";
export declare const SETTINGS_VERSION = 1;
export declare const SETTINGS_SECTIONS: readonly ["context", "wake", "life", "diary", "backup", "debug", "drift", "tic", "look", "vision", "model", "subplugins", "learn", "weather", "reject", "reply", "search", "recall", "panel", "control", "modules"];
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];
export interface SettingsStore {
    readonly path: string;
    read(section: SettingsSection): unknown;
    save(section: SettingsSection, value: unknown): {
        ok: boolean;
        error?: string;
    };
}
export declare const LEGACY_SECTION_FILES: ReadonlyArray<{
    file: string;
    section: SettingsSection;
}>;
export declare const LEGACY_STATE_FILES: ReadonlyArray<{
    file: string;
    section: SettingsSection;
}>;
export declare const OBSOLETE_SETTINGS_FILES: readonly string[];
