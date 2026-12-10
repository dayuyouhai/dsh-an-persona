import { type VectorDiskFiles } from '../model_files.js';
export declare const DEFAULT_VECTOR_RELEASE = "bge-small-zh-v1.5/q8";
export declare const CUSTOM_VECTOR_RELEASE = "custom";
export interface ApiVectorRef {
    slug: string;
    name: string;
    baseUrl: string;
    model: string;
    dim: number;
}
export interface LocalVectorRef {
    releaseId: string;
    dir?: string;
    dim: number;
    pooling: 'cls' | 'mean';
    files?: VectorDiskFiles;
}
export interface VectorSourcePoint {
    sourceId: string;
    provider: 'local' | 'api';
    runtimeKey: string;
    dim: number;
    local?: LocalVectorRef;
    api?: ApiVectorRef;
}
export interface VectorSourceFile {
    sourceId: string;
    updatedAt: string;
}
export declare function readVectorSource(stateDir: string): VectorSourceFile | undefined;
export declare function writeVectorSource(stateDir: string, sourceId: string): void;
export declare function runtimeKeyOf(point: VectorSourcePoint): string;
export interface VectorSourceResolver {
    manifestDimOf(releaseId: string): number | undefined;
    manifestFilesOf(releaseId: string): VectorDiskFiles;
    releasedDirOf(): string;
    customDirOf(): string | undefined;
    customMetaOf(): {
        dim: number;
        pooling: 'cls' | 'mean';
    } | undefined;
    apiSourceOf(slug: string): {
        baseUrl: string;
        model: string;
        dim?: number;
        probeState?: string;
    } | undefined;
}
export type ResolveResult = {
    ok: true;
    point: VectorSourcePoint;
} | {
    ok: false;
    reason: string;
};
export declare function resolveVectorSource(sourceId: string, r: VectorSourceResolver): ResolveResult;
export declare function defaultVectorSource(r: VectorSourceResolver): VectorSourcePoint | undefined;
export declare function writeFileAtomic(path: string, content: string): void;
