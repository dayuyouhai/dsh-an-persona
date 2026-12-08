import type { DatabaseSync } from 'node:sqlite';
export declare const MEMORY_LAYERS_META_KEY = "memory_layers_version";
export declare const MEMORY_LAYERS_VERSION = "1";
export declare const CONVERSATION_GAP_MS: number;
export declare const ARTIFACT_MIN_CHARS = 200;
export declare const EPISODE_MAX_CHARS = 8000;
export declare const EPISODE_MAX_MESSAGES = 50;
export declare const EPISODE_OVERLAP_MESSAGES = 1;
export interface LayerInput {
    rid: number;
    kind: string;
    id: string;
    at: string;
    scope: string;
    personId?: string | null;
    text: string;
    conversationId?: string | null;
    rebuildEpisode?: boolean;
}
export interface LayerResult {
    contentHash: string;
    canonicalId: string;
    conversationId: string;
    artifactId?: string;
}
export declare function chatTextOfBody(body: unknown): string;
export declare function recordTextOf(kind: string, body: unknown): string;
export declare function rebuildEpisodes(db: DatabaseSync, scope: string, conversationId: string): void;
export declare function applyRecordLayers(db: DatabaseSync, input: LayerInput): LayerResult;
export declare function backfillMemoryLayers(db: DatabaseSync): number;
export declare function ensureMemoryLayers(db: DatabaseSync): number;
