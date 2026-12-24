import type { Ledger } from '../memory/db/ledger.js';
import type { DebugLog } from '../memory/debug_log.js';
import type { MindMoveResult } from '../memory/mind_evolve.js';
import type { InferPort } from '../llm/gateway.js';
import type { MindService } from './mind_service.js';
export interface MindEvolveDeps {
    mind: MindService;
    ledger: Ledger;
    infer: () => InferPort;
    debugLog: Pick<DebugLog, 'write'>;
    now: () => number;
}
export type MindEvolveMove = MindMoveResult | 'rejected' | 'bad-output';
export interface MindEvolveClusterMark {
    at: string;
    move: MindEvolveMove;
    note?: string;
}
export interface MindEvolveState {
    lastAt?: string;
    lastMove?: MindEvolveMove;
    dayKey?: string;
    dayRuns?: number;
    dayActions?: number;
    clusters?: Record<string, MindEvolveClusterMark>;
    runs?: number;
    lastError?: string;
    lastNote?: string;
}
export interface MindEvolveStatus {
    state: 'idle' | 'blocked' | 'stalled';
    blocked?: 'no-model' | 'ledger-broken';
    lastAt?: string;
    lastMove?: MindEvolveMove;
    lastError?: string;
    ripeCount: number;
    pendingRipeCount: number;
    oldestRipeHours?: number;
    actionsToday: number;
    attemptsToday: number;
    runsToday: number;
    dailyCap: number;
    batchSize: number;
    stalled: boolean;
}
export interface MindEvolveRuntime {
    dueAt(): number | undefined;
    run(): Promise<'ran' | 'skipped' | 'retry'>;
    status(): MindEvolveStatus;
}
export declare function createMindEvolveRuntime(deps: MindEvolveDeps): MindEvolveRuntime;
