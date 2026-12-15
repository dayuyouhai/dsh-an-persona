import { type LearnDigestTarget, type LearnTopicBoard } from '../../core/learn_topic.js';
import type { KnowledgeStore } from '../../memory/knowledge.js';
import type { LearnDigestRuntime } from '../../controller/learn_digest.js';
export interface DigestBacklogItem {
    key: string;
    target: LearnDigestTarget;
    rank: number;
    since: string;
    topicId?: string;
    notBefore?: string;
}
export declare function collectDigestBacklog(board: LearnTopicBoard, knowledge: KnowledgeStore): DigestBacklogItem[];
export declare function nextBacklogItem(items: DigestBacklogItem[], now: number): DigestBacklogItem | undefined;
export type BacklogRun = {
    status: 'none';
} | {
    status: 'deferred';
    count: number;
} | {
    status: 'ran';
    item: DigestBacklogItem;
    ok: boolean;
    refs: number;
    message?: string;
};
export declare function runBacklogDigest(input: {
    board: LearnTopicBoard;
    knowledge: KnowledgeStore;
    digest: LearnDigestRuntime;
    now: number;
}): Promise<BacklogRun>;
