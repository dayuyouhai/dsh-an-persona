import type { DatabaseSync } from 'node:sqlite';
export declare const MEMORY_LAYERS_META_KEY = "memory_layers_version";
export declare const MEMORY_LAYERS_VERSION = "1";
export declare const CONVERSATION_GAP_MS: number;
export declare const ARTIFACT_MIN_CHARS = 200;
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
export declare function scopeOfRaw(raw: unknown): string;
export declare function asString(raw: unknown): string;
export declare function chatTextOfBody(body: unknown): string;
export declare function parseBody(raw: unknown): unknown;
export declare function recordTextOf(kind: string, body: unknown): string;
export declare function newConversationId(scope: string, at: string, rid: number): string;
export declare function gapMs(previousAt: string, at: string): number;
export declare function rebuildEpisodes(db: DatabaseSync, scope: string, conversationId: string): void;
export declare function applyRecordLayers(truth: DatabaseSync, input: LayerInput, layersDb?: DatabaseSync): LayerResult;
export declare function repairArtifactCounts(truth: DatabaseSync): void;
