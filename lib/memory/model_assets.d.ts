import { type ModelKind } from './model_paths.js';
export interface ModelVectorPort {
    status(): {
        model: {
            state: string;
            reason?: string;
            dim: number;
            model?: string;
        };
    };
    reloadModel?: () => Promise<{
        state: string;
        dim: number;
        model?: string;
    }>;
    rebuild(): Promise<void>;
    sync?: () => Promise<void>;
    activateRetired?: (model: string) => Promise<{
        scopes: number;
        points: number;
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
}
export interface ModelAssetsPort {
    status(): {
        vector: ModelAssetStatus;
        fact: ModelAssetStatus;
    };
    install(kind: ModelAssetKind, bytes: Uint8Array): Promise<{
        ok: true;
        status: ModelAssetStatus;
    } | {
        ok: false;
        error: string;
    }>;
    installFromDir(kind: ModelAssetKind, dir: string): Promise<{
        ok: true;
        status: ModelAssetStatus;
    } | {
        ok: false;
        error: string;
    }>;
    activatePrevious?(model: string): Promise<ActivatePreviousResult>;
}
export type ActivatePreviousResult = {
    ok: true;
    model: string;
    dim: number;
    scopes: number;
    points: number;
    status: ModelAssetStatus;
} | {
    ok: false;
    error: string;
};
export declare function createModelAssets(deps: {
    vectors: ModelVectorPort;
    factAudit?: FactAuditModelPort;
    root?: string;
}): ModelAssetsPort;
