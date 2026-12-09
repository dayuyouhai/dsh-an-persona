import { type FactAuditModelPort, type ModelVectorPort } from './model_assets.js';
import { type ModelRelease } from './model_files.js';
import { type ModelKind } from './model_paths.js';
export declare const DOWNLOAD_STATES: readonly ["queued", "downloading", "verifying", "installing", "ready", "paused", "cancelled", "failed"];
export type DownloadState = (typeof DOWNLOAD_STATES)[number];
export interface DownloadTask {
    kind: ModelKind;
    state: DownloadState;
    bytesDone: number;
    bytesTotal: number;
    speedBps: number;
    startedAt: string;
    updatedAt: string;
    reason?: string;
    source?: string;
}
export interface ModelDownloader {
    status(): Partial<Record<ModelKind, DownloadTask>>;
    start(kind: ModelKind, source?: string): Promise<{
        ok: true;
        task: DownloadTask;
    } | {
        ok: false;
        error: string;
    }>;
    cancel(kind: ModelKind): boolean;
    clear(kind: ModelKind): boolean;
    restore(): void;
}
export interface ModelDownloaderDeps {
    vectors: ModelVectorPort;
    factAudit?: FactAuditModelPort;
    fetchImpl?: typeof fetch;
    catalog?: Record<ModelKind, ModelRelease>;
    root?: string;
    install?: (kind: ModelKind, dir: string) => Promise<{
        ok: boolean;
        error?: string;
    }>;
    now?: () => number;
}
export declare function createModelDownloader(deps: ModelDownloaderDeps): ModelDownloader;
export declare function hasPartial(root: string, kind: ModelKind): boolean;
