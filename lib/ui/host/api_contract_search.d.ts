import type { SearchMode } from '../../core/search_mode.js';
export interface SearchStatusSnapshot {
    mode: SearchMode;
    model: {
        state: string;
        reason?: string;
        dim: number;
    };
    indexes: Array<{
        scope: string;
        count: number;
        builtAt?: string;
        bytes: number;
    }>;
    building?: {
        scope: string;
        done: number;
        total: number;
        reused: number;
    };
    queue?: {
        pending: number;
        lastSeq: number;
        checkpoint: number;
        dead: number;
    };
    lastSyncMs?: number;
}
export interface SearchApi {
    status(): SearchStatusSnapshot;
    sync(): Promise<void>;
    rebuild(): Promise<void>;
    reloadModel?: () => Promise<{
        state: string;
        dim: number;
    }>;
}
