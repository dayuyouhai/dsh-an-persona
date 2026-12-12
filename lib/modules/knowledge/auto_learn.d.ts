import type { LearnAutoSettings, LearnAutoStatus } from '../../core/learn_auto.js';
import type { LearnApi } from '../../core/learn.js';
import type { Ledger } from '../../memory/db/ledger.js';
import type { InferPort } from '../../llm/gateway.js';
import type { LearnSearchPort } from '../../controller/learn_search.js';
import { type AutoLearnPlan, type AutoLearnPlanContext, type AutoLearnPlanInput } from './learn_auto_plan.js';
import type { LearnDigestRuntime } from '../../controller/learn_digest.js';
export type AutoLearnCheck = 'skip' | 'armed' | 'ran';
export interface AutoLearnScheduler {
    check(): Promise<AutoLearnCheck>;
    dueAt(): number | undefined;
    status(): LearnAutoStatus;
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
    migrateLegacy?: () => Promise<void>;
    plan?: (input: AutoLearnPlanInput) => Promise<AutoLearnPlan | undefined>;
    search?: LearnSearchPort;
    probeQuery?: string;
    now?: () => number;
}
export declare function createAutoLearnScheduler(deps: AutoLearnDeps): AutoLearnScheduler;
