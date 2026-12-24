import type { KnowledgeDraft, KnowledgeEntry } from '../core/learn.js';
import { type LearnDigestTarget } from '../core/learn_topic.js';
import type { KnowledgeStore } from '../memory/knowledge.js';
import type { InferPort } from '../llm/gateway.js';
export interface DigestOutcome {
    ok: boolean;
    entry?: KnowledgeEntry;
    refs: string[];
    code?: string;
    message?: string;
}
export interface LearnDigestRuntime {
    consolidate(topic: LearnDigestTarget): Promise<DigestOutcome>;
}
export interface LearnDigestDeps {
    knowledge: KnowledgeStore;
    infer: InferPort;
    note?: (text: string) => void;
    syncVectors?: () => void;
    now?: () => number;
}
export declare function parseDigest(raw: string, allowedIds?: ReadonlySet<string>): {
    kind: 'ok';
    draft: KnowledgeDraft;
} | {
    kind: 'bad';
    message: string;
};
export declare function digestCounter(content: string): string | undefined;
export declare function digestBody(value: string): string;
export declare function digestBodyLength(value: string): number;
export declare function createLearnDigestRuntime(deps: LearnDigestDeps): LearnDigestRuntime;
