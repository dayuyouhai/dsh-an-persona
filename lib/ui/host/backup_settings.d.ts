import type { SettingsStore } from '../../core/settings.js';
export interface BackupSettings {
    dir: string;
    autoDays: number;
    keep: number;
}
export declare const BACKUP_SETTINGS_DEFAULTS: BackupSettings;
export declare function resolveBackupSettings(input: unknown): BackupSettings;
export interface BackupSettingsStore {
    current(): BackupSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: BackupSettings;
    };
    lastAutoAt(): string | undefined;
    markAuto(at: string): void;
}
export declare function createBackupSettingsStore(options: {
    settings: SettingsStore;
    fallback: BackupSettings;
}): BackupSettingsStore;
