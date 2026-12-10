import { type ModelKind } from './model_paths.js';
import { type ModelRelease } from './model_files.js';
export interface ModelVectorPort {
    status(): {
        model: {
            state: string;
            reason?: string;
            dim: number;
        };
    };
    reloadModel?: () => Promise<{
        state: string;
        dim: number;
    }>;
    rebuild(): Promise<void>;
    selectSource?: (sourceId: string, opts: {
        confirmRebuild?: boolean;
        confirmExternal?: boolean;
    }) => Promise<{
        ok: boolean;
        error?: string;
    }>;
}
export interface FactAuditModelPort {
    status(): {
        model: {
            state: string;
            reason?: string;
            model?: string;
        };
    };
    reload(): Promise<{
        state: string;
        reason?: string;
        model?: string;
    }>;
}
export type ModelAssetKind = ModelKind;
export interface ModelAssetStatus {
    state: string;
    reason?: string;
    model?: string;
    bytes?: number;
    slot?: 'released' | 'custom';
    releaseId?: string;
}
export interface ModelAssetsPort {
    status(): {
        vector: ModelAssetStatus;
        fact: ModelAssetStatus;
        custom?: ModelAssetStatus;
    };
    install(kind: ModelAssetKind, bytes: Uint8Array, target?: 'released' | 'custom', releaseId?: string): Promise<{
        ok: true;
        status: ModelAssetStatus;
    } | {
        ok: false;
        error: string;
    }>;
    installFromDir(kind: ModelAssetKind, dir: string, target?: 'released' | 'custom', releaseId?: string): Promise<{
        ok: true;
        status: ModelAssetStatus;
    } | {
        ok: false;
        error: string;
    }>;
}
export interface CustomReleaseMeta {
    releaseId: 'custom';
    dim: number;
    pooling: 'cls' | 'mean';
    label: string;
    installedAt: string;
}
export declare function readCustomMeta(dir: string): CustomReleaseMeta | undefined;
export declare function createModelAssets(deps: {
    vectors: ModelVectorPort;
    factAudit?: FactAuditModelPort;
    root?: string;
    customRoot?: string;
    activeSourceId?: () => string;
    releases?: ModelRelease[];
}): ModelAssetsPort;
