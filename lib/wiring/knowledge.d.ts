import type { LearnTrace } from '../controller/learn_distill.js';
import type { LearnSearchPort } from '../controller/learn_search.js';
import type { TicLearning } from '../controller/tic_learn.js';
import type { KnowledgeModuleDeps } from '../modules/knowledge/runtime.js';
import type { WiringContext } from './context.js';
interface PendingThreadWire {
    headId: string;
    text: string;
    question: string;
    since: string;
}
export interface KnowledgeWiring {
    tic?: TicLearning;
    traceLearn: (trace: LearnTrace) => void;
    syncVectors: () => void | Promise<void>;
    search?: LearnSearchPort;
    lifeState?: () => string[];
    threads?: () => PendingThreadWire[];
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
export declare function wireKnowledge(ctx: WiringContext, extra: KnowledgeWiring): KnowledgeModuleDeps;
export {};
