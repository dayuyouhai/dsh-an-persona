import type { SearchMode } from '../core/search_mode.js';
import type { VectorStatus } from '../memory/vector/embedder.js';
import type { BuildProgress, VectorSnapshot } from '../memory/vector/index.js';
import type { VectorOutboxStatus } from '../memory/db/vector_outbox.js';
import type { ObjectIndexView } from '../memory/object_health.js';
import type { RetiredIndexView } from '../memory/vector/generation_meta.js';
export interface VectorStatusReport {
    mode: SearchMode;
    model: VectorStatus;
    indexes: VectorSnapshot[];
    building?: BuildProgress;
    lastSyncMs?: number;
    queue?: VectorOutboxStatus;
    object?: ObjectIndexView;
    retired?: RetiredIndexView[];
}
