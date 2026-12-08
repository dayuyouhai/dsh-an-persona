export type BackupScopeKind = 'all' | 'memory' | 'settings';
export interface DataBackupFile {
    path: string;
    bytes: number;
    sha256: string;
}
export interface DataBackupManifest {
    id: string;
    at: string;
    reason: string;
    scope: BackupScopeKind;
    fileCount: number;
    totalBytes: number;
    files: DataBackupFile[];
}
export interface DataBackupSummary {
    id: string;
    at: string;
    reason: string;
    scope: BackupScopeKind;
    fileCount: number;
    totalBytes: number;
}
export declare function collectDataFiles(dataDir: string, scope?: BackupScopeKind, options?: {
    skipAbs?: string;
}): DataBackupFile[];
export interface DataDirCopyResult {
    database: boolean;
    settings: boolean;
    files: number;
    bytes: number;
}
export interface DataDirCopyOptions {
    overwrite?: boolean;
}
export declare function copyDataDir(source: string, target: string, options?: DataDirCopyOptions): DataDirCopyResult;
export declare function createDataBackup(dataDir: string, destDir: string, reason: string, now?: Date): DataBackupManifest;
export declare function listDataBackups(destDir: string): DataBackupSummary[];
export declare function verifyDataBackup(destDir: string, id: string): string[];
export interface RestoreResult {
    safetyId: string;
    restored: number;
    missing: number;
}
export declare function restoreDataBackup(dataDir: string, destDir: string, id: string, scope?: BackupScopeKind, now?: Date): RestoreResult;
export declare function removeDataBackup(destDir: string, id: string): boolean;
export declare function pruneDataBackups(destDir: string, keep: number): string[];
export declare function defaultBackupDir(dataDir: string): string;
