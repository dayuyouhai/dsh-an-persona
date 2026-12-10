export interface ModelMigration {
    moved: boolean;
    from: string;
    to: string;
    reason?: string;
    bytes?: number;
}
export declare function migratePackageModels(from?: string, to?: string, stateTo?: string, downloadsTo?: string): ModelMigration;
