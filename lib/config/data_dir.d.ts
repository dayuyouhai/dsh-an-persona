export declare const DATA_DIR_LOCATION_FILE = "persona-location.json";
export type DataDirSource = 'config' | 'panel' | 'default';
export interface DataDirSelection {
    dir: string;
    source: DataDirSource;
    override: string;
    defaultDir: string;
    staleOverride?: {
        path: string;
        reason: 'missing' | 'not-directory';
        recovered: string;
    };
}
export interface DataDirProbe {
    dir: string;
    exists: boolean;
    isDirectory: boolean;
    hasDatabase: boolean;
    hasAttachments: boolean;
    hasSettings: boolean;
}
export interface DataDirEntry {
    name: string;
    path: string;
}
export interface DataDirListing {
    path: string;
    parent: string | null;
    entries: DataDirEntry[];
    truncated: boolean;
    hasDatabase: boolean;
}
export type DataDirBrowseResult = {
    ok: true;
    listing: DataDirListing;
} | {
    ok: false;
    error: 'bad-path' | 'not-found' | 'not-directory';
};
export declare function dataDirLocationPath(): string;
export declare function readDataDirOverride(): string;
export declare function writeDataDirOverride(dir: string): void;
export declare function clearDataDirOverride(): boolean;
export declare function dataDirSelection(configured: string): DataDirSelection;
export declare function findDataDirNear(missingPath: string): string | undefined;
export declare function normalizeDataDirInput(raw: unknown): {
    ok: true;
    dir: string;
} | {
    ok: false;
    code: 'bad-type' | 'bad-path' | 'relative-path';
};
export declare function probeDataDir(dir: string): DataDirProbe;
export declare function browseDataDir(input: string | null): DataDirBrowseResult;
export declare function sameDataDir(a: string, b: string): boolean;
export declare function isDataDirInside(child: string, parent: string): boolean;
