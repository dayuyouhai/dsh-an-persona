import type { KnowledgeSource, LearnFolderOutcome, LearnOutcome } from '../core/learn.js';
import type { KnowledgeStore } from '../memory/knowledge.js';
import type { Ledger } from '../memory/db/ledger.js';
import type { InferPort } from '../llm/gateway.js';
import type { LearnMaterialView } from './learn_prompt.js';
import { type LocalPickItem } from './learn_local_pick.js';
export interface LocalMaterial extends LearnMaterialView {
    kind: 'local';
    source: KnowledgeSource;
}
export interface LocalLearnDeps {
    knowledge: KnowledgeStore;
    infer: InferPort;
    ledger?: Ledger;
    localPick?: (folder: string, names: string[], recentLearn: string[]) => Promise<LocalPickItem[] | undefined>;
}
export type LocalLearnOne = (material: LocalMaterial, focus: string | undefined) => Promise<LearnOutcome>;
export declare function learnLocalFolder(deps: LocalLearnDeps, rawPath: string, rawFocus: string | undefined, learnOne: LocalLearnOne): Promise<LearnFolderOutcome>;
