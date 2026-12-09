import type { SearchMode } from '../../core/search_mode.js';
import type { RetiredIndexView } from '../../memory/vector/generation_meta.js';
export interface SearchStatusSnapshot {
    mode: SearchMode;
    model: {
        state: string;
        reason?: string;
        dim: number;
        model?: string;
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
    retired?: RetiredIndexView[];
}
export interface SearchApi {
    status(): SearchStatusSnapshot;
    sync(): Promise<void>;
    rebuild(): Promise<void>;
    reloadModel?: () => Promise<{
        state: string;
        dim: number;
        model?: string;
    }>;
    retired?: () => RetiredIndexView[];
    deleteRetired?: () => {
        generations: number;
        bytes: number;
    };
    activateRetired?: (model: string) => Promise<{
        scopes: number;
        points: number;
    }>;
}
