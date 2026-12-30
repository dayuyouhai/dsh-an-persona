import type { LearnRuntime } from './learn_runtime.js';
import type { SearchOnceResult } from '../core/search_types.js';
import type { LifeSearchIntent } from '../llm/life_intent.js';
import type { LifeCaseStore } from '../memory/life_case_store.js';
import type { SearchPort } from './pipeline_types.js';
export interface LifeSearchDeps {
    store: Pick<LifeCaseStore, 'claimSearch' | 'claimKeep' | 'noteResult'>;
    learn?: Pick<LearnRuntime, 'search' | 'learnNow'>;
    forbidden: () => string[];
    recentUserTexts: () => string[];
    now?: () => number;
    trace?: (line: string) => void;
}
export interface LifeSearchRuntime {
    leakOf(query: string): string | undefined;
    run(intent: LifeSearchIntent, maxSearchesPerDay: number, maxKeepsPerDay: number): Promise<{
        ok: true;
        titles: string[];
    } | {
        ok: false;
        code: string;
        message?: string;
    }>;
    runOnce(intent: Pick<LifeSearchIntent, 'query'>, maxSearchesPerDay: number): Promise<SearchOnceResult>;
}
export declare function createChatSearchPort(learn: Pick<LearnRuntime, 'search'>): SearchPort;
export declare function createLifeSearch(deps: LifeSearchDeps): LifeSearchRuntime;
