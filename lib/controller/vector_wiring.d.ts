import { type VectorStatus } from '../memory/vector/embedder.js';
import { type BuildProgress, type VectorSnapshot } from '../memory/vector/index.js';
import { type PruneReport, type VectorIndex, type VectorScope } from '../memory/vector/store.js';
import { type VectorDrainResult } from '../memory/vector/outbox.js';
import type { VectorOutboxStatus } from '../memory/db/vector_outbox.js';
import type { DbHandle } from '../memory/db/connect.js';
import type { Ledger } from '../memory/db/ledger.js';
import { type LookupDeps, type LookupRequest } from '../memory/lookup.js';
import type { EventRow, MemoryHit, PersonRow } from '../memory/lookup_kernel.js';
import type { PeopleRuntime } from '../memory/people_runtime.js';
import type { DebugLog } from '../memory/debug_log.js';
import type { SearchMode } from '../config/schema.js';
import { type AutoRecallResult } from './auto_recall.js';
import type { ObjectIndexView } from '../memory/object_health.js';
import { type OwnWordReport } from '../memory/own_words.js';
import { type LookupPackWiring } from './lookup_pack_wiring.js';
export interface VectorStatusReport {
    mode: SearchMode;
    model: VectorStatus;
    indexes: VectorSnapshot[];
    building?: BuildProgress;
    pruning?: boolean;
    pruneError?: string;
    lastSyncMs?: number;
    queue?: VectorOutboxStatus;
    object?: ObjectIndexView;
    source?: {
        sourceId: string;
        runtimeKey: string;
        provider: 'local' | 'api';
        dim: number;
    };
}
export interface VectorWiring {
    mode(): SearchMode;
    index(scope: VectorScope): VectorIndex | undefined;
    vectorize(request: LookupRequest): Promise<LookupRequest>;
    sync(): Promise<void>;
    rebuild(): Promise<void>;
    status(): VectorStatusReport;
    warmup(): Promise<VectorStatus>;
    reloadModel(): Promise<VectorStatus>;
    dispose(): Promise<void>;
    selectSource(sourceId: string, opts: {
        confirmRebuild?: boolean;
        confirmExternal?: boolean;
    }): Promise<{
        ok: true;
        switched: boolean;
        rebuilt: boolean;
    } | {
        ok: false;
        error: string;
    }>;
    activeSourceId(): string;
    listSources(): Array<{
        sourceId: string;
        label: string;
        dim: number;
        available: boolean;
        reason?: string;
    }>;
    pruneOldIndexes(): Promise<PruneReport>;
    chunkPending(): number;
    drainChunk(limit?: number): Promise<VectorDrainResult | undefined>;
}
export interface SearchLayer extends LookupPackWiring {
    lookup: (request: LookupRequest) => MemoryHit[];
    guestLookup: (request: LookupRequest) => MemoryHit[];
    vectors: VectorWiring;
    recall: (input: {
        text: string;
        before?: string;
    }) => Promise<AutoRecallResult>;
    ownWords: (text: string, personId: string) => OwnWordReport;
}
export interface GuestSources {
    events(scope: string): EventRow[];
    person(scope: string): PersonRow | undefined;
}
export interface SearchLayerDeps {
    db?: DbHandle;
    indexDb?: DbHandle;
    ledger?: Ledger;
    lookup: LookupDeps;
    guest?: GuestSources;
    people?: Pick<PeopleRuntime, 'log' | 'cardFor'>;
    debug?: Pick<DebugLog, 'write'>;
    vectorQuota?: () => number;
    evidenceMax?: () => number;
    objectRouter?: () => 'off' | 'shadow' | 'on';
    objectAutoBuild?: boolean;
    stateDir?: string;
    modelRoot?: string;
    fetchImpl?: typeof fetch;
}
export declare function setupSearch(deps: SearchLayerDeps): SearchLayer;
