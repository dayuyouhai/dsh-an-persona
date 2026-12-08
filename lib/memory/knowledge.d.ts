import type { KnowledgeDraft, KnowledgeEntry, KnowledgeSource, LearnTopicTag } from '../core/learn.js';
import type { LearnMergeAudit, LearnMergeFields } from '../core/learn_merge.js';
import type { RecordsDb } from './db/store.js';
export declare const KNOWLEDGE_KIND = "learn";
export interface PutKnowledgeInput extends KnowledgeDraft {
    source: KnowledgeSource;
    focus?: string;
    distilledBy?: string;
    at?: string;
}
export interface KnowledgeStore {
    put(input: PutKnowledgeInput): KnowledgeEntry | undefined;
    list(limit?: number): KnowledgeEntry[];
    scan(limit?: number): KnowledgeEntry[];
    get(id: string): KnowledgeEntry | undefined;
    search(query: string, limit?: number): KnowledgeEntry[];
    count(): number;
    remove(id: string): boolean;
    applyMerge(input: KnowledgeMergeInput): LearnMergeAudit | undefined;
    setTopic(ids: string[], topic: LearnTopicTag): number;
    applyDigest(input: KnowledgeDigestInput): KnowledgeEntry | undefined;
}
export interface KnowledgeMergeInput extends LearnMergeFields {
    batchId: string;
    at: string;
    refs: string[];
    keep: string;
    note: string;
}
export interface KnowledgeDigestInput {
    digest: PutKnowledgeInput;
    refs: string[];
    batchId: string;
    at: string;
    note: string;
}
export declare const MAX_LIST = 200;
export declare function createKnowledgeStore(db: RecordsDb | undefined): KnowledgeStore;
