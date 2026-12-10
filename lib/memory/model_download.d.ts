import { type FactAuditModelPort, type ModelVectorPort } from './model_assets.js';
import { type ModelRelease } from './model_files.js';
import { type ModelKind } from './model_paths.js';
export declare const DOWNLOAD_STATES: readonly ["queued", "downloading", "verifying", "installing", "ready", "paused", "cancelled", "failed"];
export type DownloadState = (typeof DOWNLOAD_STATES)[number];
export interface DownloadTask {
    kind: ModelKind;
    key: string;
    state: DownloadState;
    bytesDone: number;
    bytesTotal: number;
    speedBps: number;
    startedAt: string;
    updatedAt: string;
    reason?: string;
}
export interface ModelDownloader {
    status(): Record<string, DownloadTask>;
    start(kind: ModelKind, releaseId?: string, mirrorId?: string): Promise<{
        ok: true;
        task: DownloadTask;
    } | {
        ok: false;
        error: string;
    }>;
    cancel(kind: ModelKind, releaseId?: string): boolean;
    clear(kind: ModelKind, releaseId?: string): boolean;
    restore(): void;
}
export interface ModelDownloaderDeps {
    vectors: ModelVectorPort;
    factAudit?: FactAuditModelPort;
    fetchImpl?: typeof fetch;
    catalog?: {
        vector: ModelRelease[];
        fact: ModelRelease;
    };
    root?: string;
    install?: (kind: ModelKind, dir: string, releaseId?: string) => Promise<{
        ok: boolean;
        error?: string;
    }>;
    now?: () => number;
    activeSourceId?: () => string;
}
export declare function createModelDownloader(deps: ModelDownloaderDeps): ModelDownloader;
export declare function hasPartial(root: string, key: string): boolean;
