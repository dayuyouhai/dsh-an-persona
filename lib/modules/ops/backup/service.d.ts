import type { BackupScopeKind, DataBackupSummary } from './data_backup.js';
export interface BackupSettingsLike {
    current(): {
        dir: string;
        autoDays: number;
        keep: number;
    };
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: {
            dir: string;
            autoDays: number;
            keep: number;
        };
    };
    lastAutoAt(): string | undefined;
    markAuto(at: string): void;
}
export interface BackupApiView {
    settings: {
        dir: string;
        autoDays: number;
        keep: number;
    };
    lastAutoAt: string | undefined;
    backups: DataBackupSummary[];
    nextAutoAt: string;
}
export interface BackupFacade {
    view(): BackupApiView;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: {
            dir: string;
            autoDays: number;
            keep: number;
        };
    };
    create(reason?: 'manual' | 'auto'): DataBackupSummary;
    restore(id: string, scope: BackupScopeKind): {
        safetyId: string;
        restored: number;
        missing: number;
    };
    verify(id: string): string[];
    remove(id: string): boolean;
}
export interface BackupDbLike {
    close(): void;
    reopen(): boolean;
}
export declare function createBackupFacade(options: {
    dataDir: string;
    store: BackupSettingsLike;
    auto?: {
        nextAt(): number | undefined;
    };
    db?: BackupDbLike;
}): BackupFacade;
