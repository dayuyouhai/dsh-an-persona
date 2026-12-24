import type { KnowledgeSource, LearnApi, LearnRequest, LearnSourceFailureKind, LearnTopicTag } from '../core/learn.js';
import type { LearnIntent } from '../llm/contract.js';
import type { FileStore, StoredFile } from '../memory/attachment_files.js';
import type { KnowledgeStore } from '../memory/knowledge.js';
import type { Ledger } from '../memory/db/ledger.js';
import { type LearnTrace } from './learn_distill.js';
import type { InferPort } from '../llm/gateway.js';
import type { LearnMaterialView } from './learn_prompt.js';
import type { LearnSearchPort, SearchOutcome } from './learn_search.js';
import type { LocalPickItem } from './learn_local_pick.js';
export interface LearnRuntime extends LearnApi {
    queue(input: {
        intent: LearnIntent;
        files?: StoredFile[];
        searchOutcome?: SearchOutcome;
    }): void;
    search(query: string): Promise<SearchOutcome>;
    topics(): Array<{
        label: string;
        status: string;
        createdAt?: string;
    }>;
}
export interface LearnRuntimeDeps {
    knowledge: KnowledgeStore;
    files: FileStore;
    infer: InferPort;
    summary?: () => string | undefined;
    days?: () => string[];
    recentLearn?: () => string[];
    search?: LearnSearchPort;
    hasSearchModel?: () => boolean;
    ticQueue?: (input: {
        intent: LearnIntent;
        files?: StoredFile[];
    }) => void;
    ledger?: Ledger;
    localPick?: (folder: string, names: string[], recentLearn: string[]) => Promise<LocalPickItem[] | undefined>;
    note: (text: string) => void;
    trace?: (trace: LearnTrace) => void;
    syncVectors?: () => void;
    topicBoard?: () => Array<{
        label: string;
        status: string;
        createdAt?: string;
    }>;
    topicSeed?: (keyword: string) => {
        label: string;
        tag: LearnTopicTag;
        created: boolean;
        status: 'active' | 'parked' | 'closed';
        retired: boolean;
    } | undefined;
    lifeState?: () => string[];
}
interface Material extends LearnMaterialView {
    source: KnowledgeSource;
    searchModel?: string;
    persist?: () => Promise<StoredFile>;
}
interface MaterialError {
    error: string;
    message: string;
    sourceKind?: LearnSourceFailureKind;
}
export type { Material };
export declare const EMPTY_LEARN_API: LearnApi;
export type MaterialRequest = LearnRequest & {
    files?: StoredFile[];
};
export declare function resolveMaterials(deps: Pick<LearnRuntimeDeps, 'files' | 'search'>, input: MaterialRequest): Promise<Material[] | MaterialError>;
export declare function createLearnRuntime(deps: LearnRuntimeDeps): LearnRuntime;
