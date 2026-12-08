import { type RecallStore } from '../memory/recall_store.js';
import type { LookupRequest, MemoryHit } from '../memory/lookup.js';
import type { ChatRow, LookupDeps } from '../memory/lookup_kernel.js';
import type { SummaryIndex } from '../memory/summary_index.js';
import { type EvidencePack } from '../memory/evidence_pack.js';
import type { KnowledgeEntry } from '../core/learn.js';
import { type SessionLearnItem } from '../memory/session_learn.js';
import type { ObjectIndex, ObjectRoute } from '../memory/object_index.js';
export declare const RECALL_WINDOW_DAYS = 3;
export declare const RECALL_MAX = 5;
export interface AutoRecallInput {
    text: string;
    before?: string;
    history?: Array<{
        role: 'user' | 'persona';
        text: string;
    }>;
}
export interface AutoRecallResult {
    evidence: EvidencePack;
    relevant: MemoryHit[];
    recentEvents: MemoryHit[];
    sessionLearn: SessionLearnItem[];
    note?: string;
}
export interface AutoRecallDeps {
    lookup: (request: LookupRequest) => MemoryHit[];
    vectorize: (request: LookupRequest) => Promise<LookupRequest>;
    ready: () => boolean;
    store?: RecallStore;
    now?: () => number;
    knowledgeGet?: (id: string) => KnowledgeEntry | undefined;
    chatByKey?: (key: string) => ChatRow | undefined;
    summary?: SummaryIndex;
    evidenceMax?: () => number;
    objectIndex?: ObjectIndex;
    objectRouter?: () => 'off' | 'shadow' | 'on';
    objectHealth?: {
        ensureFresh(force?: boolean): void;
        usable(): boolean;
    };
    traceObjectRoute?: (route: ObjectRoute, context: ObjectRouteTraceContext) => void;
}
export interface ObjectRouteTraceContext {
    text: string;
    prevUserText?: string;
    at: number;
}
export interface AutoRecallTrace {
    relevant: number;
    recent: number;
    slots: number;
    coverage: Record<string, string>;
    items: number;
    gaps: number;
    tokens: number;
    note?: string;
}
export declare function autoRecallDepsOf(deps: {
    lookup: Pick<LookupDeps, 'chat' | 'summary' | 'knowledgeGet'>;
    evidenceMax?: () => number;
}): Pick<AutoRecallDeps, 'knowledgeGet' | 'chatByKey' | 'summary' | 'evidenceMax'>;
export declare function emptyAutoRecall(note?: string): AutoRecallResult;
export declare function autoRecallTrace(result: AutoRecallResult): AutoRecallTrace;
export declare function createAutoRecall(deps: AutoRecallDeps): (input: AutoRecallInput) => Promise<AutoRecallResult>;
