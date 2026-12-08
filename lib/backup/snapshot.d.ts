export declare const BACKUP_DIR_NAME = ".rollback";
export declare function defaultProjectRoot(): string;
export interface BackupFile {
    path: string;
    bytes: number;
    sha256: string;
}
export interface BackupManifest {
    id: string;
    at: string;
    reason: string;
    fingerprint: string;
    fileCount: number;
    totalBytes: number;
    files: BackupFile[];
}
export interface BackupSummary {
    id: string;
    at: string;
    reason: string;
    fingerprint?: string;
    fileCount: number;
    totalBytes: number;
}
export declare function backupDir(root: string): string;
export declare function stamp(date?: Date): string;
export declare function collect(root: string): BackupFile[];
export declare function fingerprint(root: string): string;
export declare function listBackups(root: string): BackupSummary[];
export declare function createBackup(root: string, reason: string): BackupManifest;
export interface AutoBackupResult {
    created: boolean;
    id?: string;
    reason: string;
    fileCount?: number;
    totalBytes?: number;
}
export declare function autoBackup(root: string, reason: string): AutoBackupResult;
export declare function verifyBackup(root: string, id: string): string[];
export declare function restoreBackup(root: string, id: string): BackupManifest;
export declare function pruneBackups(root: string, keep: number): string[];
export declare function formatBytes(bytes: number): string;
