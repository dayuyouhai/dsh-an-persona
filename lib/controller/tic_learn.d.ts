import type { LearnIntent } from '../llm/contract.js';
import type { FileStore, StoredFile } from '../memory/attachment_files.js';
import type { KnowledgeStore } from '../memory/knowledge.js';
import type { Ledger } from '../memory/db/ledger.js';
import type { TicRuntime } from '../memory/tic.js';
import { type TicApi } from '../core/tic.js';
import type { LearnTrace } from './learn_distill.js';
import type { InferPort } from '../llm/gateway.js';
import type { LearnSearchPort } from './learn_search.js';
import type { LocalPickItem } from './learn_local_pick.js';
export interface TicLearningDeps {
    tic: TicRuntime;
    enabled: () => boolean;
    infer: InferPort;
    files: FileStore;
    search?: LearnSearchPort;
    ledger?: Ledger;
    knowledge: KnowledgeStore;
    existing?: () => string[];
    note: (text: string) => void;
    trace?: (trace: LearnTrace) => void;
    localPick?: (folder: string, names: string[], recentLearn: string[]) => Promise<LocalPickItem[] | undefined>;
}
export interface TicLearning extends TicApi {
    queue(input: {
        intent: LearnIntent;
        files?: StoredFile[];
    }): void;
    status(): {
        count: number;
        lastError?: {
            at: string;
            message: string;
        };
    };
}
export declare function createTicLearning(deps: TicLearningDeps): TicLearning;
