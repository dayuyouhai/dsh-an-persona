import type { LearnTrace } from '../controller/learn_distill.js';
import type { LearnSearchPort } from '../controller/learn_search.js';
import type { TicLearning } from '../controller/tic_learn.js';
import type { KnowledgeModuleDeps } from '../modules/knowledge/runtime.js';
import type { WiringContext } from './context.js';
export interface KnowledgeWiring {
    tic?: TicLearning;
    traceLearn: (trace: LearnTrace) => void;
    syncVectors: () => void | Promise<void>;
    search?: LearnSearchPort;
}
export declare function wireKnowledge(ctx: WiringContext, extra: KnowledgeWiring): KnowledgeModuleDeps;
