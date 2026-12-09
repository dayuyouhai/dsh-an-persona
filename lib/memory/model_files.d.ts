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
    base: string;
    paths: Record<string, string>;
}
export interface DownloadPlanFile {
    file: ModelFileSpec;
    url: string;
}
export interface DownloadPlan {
    id: string;
    label: string;
    kind: 'zip' | 'files';
    zipUrl?: string;
    files: DownloadPlanFile[];
}
export interface ModelRelease {
    kind: ModelKind;
    id: string;
    label: string;
    version: string;
    provider: 'local' | 'api';
    billing: 'free' | 'metered';
    privacy: 'local' | 'external';
    installedBytes: number;
    zip: {
        name: string;
        bytes: number;
        sha256: string;
    };
    zipUrl?: string;
    mirrors?: ModelMirror[];
    files: ModelFileSpec[];
}
export declare const MODEL_ASSET_BASE = "";
export declare const MODEL_RELEASES: Record<ModelKind, ModelRelease>;
export declare function downloadUrlOf(asset: string): string | undefined;
export type DownloadSource = 'zip' | 'files' | 'none';
export declare function downloadPlansOf(rel: ModelRelease): DownloadPlan[];
export declare function sourceOfRelease(rel: ModelRelease): DownloadSource;
export declare function downloadSourceOf(kind: ModelKind): DownloadSource;
export declare function downloadConfigured(kind?: ModelKind): boolean;
