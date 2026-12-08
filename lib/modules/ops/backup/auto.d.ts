export interface AutoBackupSettingsLike {
    current(): {
        autoDays: number;
    };
    lastAutoAt(): string | undefined;
}
export declare function autoBackupDue(settings: AutoBackupSettingsLike): boolean;
export declare function nextAutoBackupAt(settings: AutoBackupSettingsLike, now?: number): number | undefined;
