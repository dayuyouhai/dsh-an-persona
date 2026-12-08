import type { DataDirBrowseResult, DataDirProbe, DataDirSource } from '../../config/data_dir.js';
export interface DataDirMigration {
    database: boolean;
    settings: boolean;
    files: number;
    bytes: number;
}
export interface DataDirMigrationOptions {
    overwrite?: boolean;
}
export interface DataDirView {
    active: string;
    defaultDir: string;
    selected: string;
    override: string;
    source: DataDirSource;
    pending: boolean;
    locked: boolean;
    locationFile: string;
    fallbackFrom?: string;
}
export interface DataDirSettingsDeps {
    active: string;
    configured: string;
    fallbackFrom?: string;
    relocate?: (target: string, options?: DataDirMigrationOptions) => DataDirMigration;
}
export type DataDirSaveResult = {
    ok: true;
    view: DataDirView;
    migrated?: DataDirMigration;
    probe?: DataDirProbe;
} | {
    ok: false;
    error: 'config-locked' | 'bad-type' | 'relative-path' | 'bad-path' | 'not-directory' | 'not-writable' | 'nested' | 'no-change' | 'empty-target' | 'copy-failed' | 'target-occupied';
    conflict?: boolean;
    view?: DataDirView;
    probe?: DataDirProbe;
};
export interface DataDirSettings {
    view(): DataDirView;
    save(patch: unknown): DataDirSaveResult;
    browse(input: string | null): DataDirBrowseResult;
    probe(input: string | null): DataDirProbe;
}
export declare function createDataDirSettings(deps: DataDirSettingsDeps): DataDirSettings;
