import type { SearchMode } from '../../core/search_mode.js';
import type { PruneReport } from '../../memory/vector/store.js';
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
    pruning?: boolean;
    pruneError?: string;
    queue?: {
        pending: number;
        lastSeq: number;
        checkpoint: number;
        dead: number;
    };
    lastSyncMs?: number;
    source?: {
        sourceId: string;
        runtimeKey: string;
        provider: 'local' | 'api';
        dim: number;
    };
}
export interface VectorSourceRow {
    sourceId: string;
    label: string;
    dim: number;
    available: boolean;
    reason?: string;
}
export interface SearchApi {
    status(): SearchStatusSnapshot;
    sync(): Promise<void>;
    rebuild(): Promise<void>;
    reloadModel?: () => Promise<{
        state: string;
        dim: number;
    }>;
    selectSource?: (sourceId: string, opts: {
        confirmRebuild?: boolean;
        confirmExternal?: boolean;
    }) => Promise<{
        ok: true;
        switched: boolean;
        rebuilt: boolean;
    } | {
        ok: false;
        error: string;
    }>;
    activeSourceId?: () => string;
    listSources?: () => VectorSourceRow[];
    pruneOldIndexes?: () => Promise<PruneReport>;
}
