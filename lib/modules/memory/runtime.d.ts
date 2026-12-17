import type { FactGuardReviewPort } from '../../controller/consolidation_facts.js';
export { retryPolicyOf, retrySkippedAction } from '../../controller/consolidation_wiring.js';
import type { ConsolidationResult } from '../../controller/consolidation_run.js';
import type { EventLog } from '../../memory/events.js';
import type { ConsolidationBatchInfo, ConsolidationWiring, ChatSource } from '../../controller/consolidation_wiring.js';
import type { Ledger } from '../../memory/db/ledger.js';
import type { PeopleRuntime } from '../../memory/people_runtime.js';
import type { Disposition, DispositionReading } from '../../memory/disposition.js';
import type { InferPort } from '../../llm/gateway.js';
import type { KnowledgeStore } from '../../memory/knowledge.js';
import type { FileStore } from '../../memory/attachment_files.js';
import { type TicLearning } from '../../controller/tic_learn.js';
import { type TicRuntime } from '../../memory/tic.js';
import type { RecordsDb } from '../../memory/db/store.js';
import type { PersonaProfile } from '../../memory/presets.js';
import { type LearnSearchPort } from '../../controller/learn_search.js';
import type { DebugEntry } from '../../memory/debug_log.js';
import type { SessionSummaryStore } from '../../memory/session_summary.js';
import type { SubjectiveLog } from '../../memory/subjective.js';
interface ModelPort {
    canRun: () => boolean;
    canRunBrain?: () => boolean;
}
export interface MemoryRuntimeDeps {
    ledger: Ledger;
    transact?: (work: () => void) => void;
    chat: ChatSource;
    chatOf?: (scope: string) => ChatSource;
    scopes?: () => string[];
    people: PeopleRuntime;
    events: EventLog;
    persona: {
        profile: () => PersonaProfile;
        disposition: () => DispositionReading;
        applyDisposition: (score: Disposition & {
            why: string;
        }, basedOn: string[]) => void;
        applyOwn: (input: {
            text: string;
            why: string;
        }, basedOn: string[]) => boolean;
        settleOwn: (reason: string) => boolean;
        removeGrowth: (text: string) => {
            ok: true;
        } | {
            ok: false;
            error: string;
        };
    };
    applyObserve: (input: {
        text: string;
        why: string;
    }, basedOn: string[]) => string | undefined;
    observations: () => Array<{
        text: string;
    }>;
    applyAdopt?: (text: string) => {
        ok: boolean;
        error?: string;
    };
    growth: {
        read(): Array<{
            text: string;
            why: string;
        }>;
    };
    growthLimit?: () => number;
    tic?: {
        db?: RecordsDb;
        enabled: () => boolean;
    };
    setTermPref: (text: string) => void;
    noteTermHeard: (text: string) => void;
    enabled: () => boolean;
    model: ModelPort;
    infer: InferPort;
    search?: LearnSearchPort;
    constitution?: () => string;
    brief?: () => string;
    knowledge: KnowledgeStore;
    files: FileStore;
    onLearnNote: (text: string) => void;
    syncVectors?: () => void;
    debugLog: {
        write(entry: DebugEntry): void;
    };
    note: (...messages: string[]) => void;
    retryPolicy?: () => {
        retry: boolean;
        maxRetries: number;
    };
    sessionSummary?: SessionSummaryStore;
    factGuard?: FactGuardReviewPort;
    subjective?: SubjectiveLog;
    onBatchApplied?: (result: ConsolidationResult, batch: ConsolidationBatchInfo) => void;
}
export interface MemoryRuntime {
    consolidation: ConsolidationWiring;
    tic?: TicLearning;
    ticStore?: TicRuntime;
}
export declare function setupMemoryRuntime(deps: MemoryRuntimeDeps): MemoryRuntime;
