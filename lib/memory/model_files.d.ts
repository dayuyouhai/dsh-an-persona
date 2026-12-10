import { type ModelKind } from './model_paths.js';
export interface ModelFileSpec {
    name: string;
    asset: string;
    bytes: number;
    sha256: string;
}
export interface ModelMirror {
    id: string;
    label: string;
    zipUrl?: string;
    assetBase?: string;
}
export interface VectorDiskFiles {
    model: string;
    config: string;
    tokenizer: string;
    tokenizerConfig: string;
}
export declare const LEGACY_VECTOR_FILES: VectorDiskFiles;
export interface ModelRelease {
    kind: ModelKind;
    id: string;
    label: string;
    version: string;
    dim?: number;
    quant?: string;
    pooling?: 'cls' | 'mean';
    recommended?: boolean;
    note?: string;
    installedBytes: number;
    zip: {
        name: string;
        bytes: number;
        sha256: string;
    };
    files: ModelFileSpec[];
    mirrors: ModelMirror[];
}
export declare const MODEL_ASSET_BASE = "";
declare function assetBase(): string;
export declare const downloadAssetBase: typeof assetBase;
export declare const MODEL_RELEASES: {
    vector: ModelRelease[];
    fact: ModelRelease;
};
export declare function vectorReleases(): ModelRelease[];
export declare function releaseOf(kind: ModelKind, id: string): ModelRelease | undefined;
export declare function vectorFilesOf(releaseId: string, releases?: ModelRelease[]): VectorDiskFiles;
export declare function downloadUrlOf(asset: string, base: string): string | undefined;
export type DownloadSource = 'zip' | 'files' | 'none';
export declare function sourceOfRelease(rel: ModelRelease, mirrorId?: string): DownloadSource;
export declare function downloadSourceOf(kind: ModelKind, releaseId?: string, mirrorId?: string): DownloadSource;
export declare function downloadConfigured(kind?: ModelKind): boolean;
export {};
