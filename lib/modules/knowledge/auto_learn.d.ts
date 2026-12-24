import type { LearnAutoSettings, LearnAutoStatus } from '../../core/learn_auto.js';
import type { LearnApi } from '../../core/learn.js';
import type { Ledger } from '../../memory/db/ledger.js';
import type { InferPort } from '../../llm/gateway.js';
import { type AutoLearnPlan, type AutoLearnPlanContext, type AutoLearnPlanInput, type PendingThread } from './learn_auto_plan.js';
import { type LearnDigestRuntime } from '../../controller/learn_digest.js';
import type { KnowledgeStore } from '../../memory/knowledge.js';
export type AutoLearnCheck = 'skip' | 'armed' | 'ran';
export interface AutoLearnScheduler {
    check(): Promise<AutoLearnCheck>;
    dueAt(): number | undefined;
    status(): LearnAutoStatus;
    seedKeywords(): number;
}
export interface AutoLearnDeps {
    active: () => boolean;
    settings: () => LearnAutoSettings;
    learn: Pick<LearnApi, 'learnNow' | 'learnFolder'>;
    infer: InferPort;
    hasSearchModel?: () => boolean;
    recentTitles: () => string[];
    ledger: Ledger;
    note: (text: string) => void;
    context?: () => AutoLearnPlanContext;
    digest?: LearnDigestRuntime;
    knowledge?: KnowledgeStore;
    migrateLegacy?: () => Promise<void>;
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
    plan?: (input: AutoLearnPlanInput) => Promise<AutoLearnPlan | undefined>;
    now?: () => number;
}
export declare function createAutoLearnScheduler(deps: AutoLearnDeps): AutoLearnScheduler;
