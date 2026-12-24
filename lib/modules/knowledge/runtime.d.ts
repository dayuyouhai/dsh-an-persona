import { type LearnRuntime } from '../../controller/learn_runtime.js';
import type { LearnTrace } from '../../controller/learn_distill.js';
import type { LearnSearchPort } from '../../controller/learn_search.js';
import { type AutoLearnScheduler } from './auto_learn.js';
import type { PendingThread } from './learn_auto_plan.js';
import type { LearnAutoSettings } from '../../core/learn_auto.js';
import type { InferPort } from '../../llm/gateway.js';
import type { KnowledgeStore } from '../../memory/knowledge.js';
import type { FileStore } from '../../memory/attachment_files.js';
import type { Ledger } from '../../memory/db/ledger.js';
import type { DaySummaryStore } from '../../memory/day_summary.js';
import type { SessionSummaryStore } from '../../memory/session_summary.js';
export interface KnowledgeModuleDeps {
    knowledge: KnowledgeStore;
    files: FileStore;
    infer: InferPort;
    sessionSummary?: SessionSummaryStore;
    day?: Pick<DaySummaryStore, 'get'>;
    ticQueue?: (input: {
        intent: Parameters<LearnRuntime['queue']>[0]['intent'];
        files?: Parameters<LearnRuntime['queue']>[0]['files'];
    }) => void;
    ledger: Ledger;
    note: (text: string) => void;
    trace?: (trace: LearnTrace) => void;
    syncVectors?: () => void;
    hasSearchModel?: () => boolean;
    search?: LearnSearchPort;
    autoLearn?: {
        settings: () => LearnAutoSettings;
        active: () => boolean;
    };
    lifeState?: () => string[];
    threads?: () => PendingThread[];
    onEvidence?: (input: {
        headId: string;
        question: string;
        knowledgeId: string;
        title: string;
    }) => void;
    onCounter?: (input: {
        headId: string;
        counter: string;
    }) => void;
}
export interface KnowledgeModule {
    learn: LearnRuntime;
    autoLearn?: AutoLearnScheduler;
    search?: LearnSearchPort;
}
export declare function setupKnowledgeModule(deps: KnowledgeModuleDeps): KnowledgeModule;
