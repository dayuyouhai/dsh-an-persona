import type { KnowledgeEntry } from '../core/learn.js';
import type { LookupRequest } from './lookup_kernel.js';
import type { MemoryHit } from './lookup_hit.js';
export declare const SESSION_LEARN_MAX = 3;
export interface SessionLearnItem {
    id: string;
    title: string;
    content: string;
    insight?: string;
    idea?: string;
    usage?: string;
}
export interface SessionLearnDeps {
    lookup: (request: LookupRequest) => MemoryHit[];
    knowledgeGet?: (id: string) => KnowledgeEntry | undefined;
}
export declare function sessionLearnQuery(text: string, history?: Array<{
    role: 'user' | 'persona';
    text: string;
}>): string;
export declare function createSessionLearn(deps: SessionLearnDeps): (input: {
    query: string;
    vector?: Float32Array;
}) => SessionLearnItem[];
