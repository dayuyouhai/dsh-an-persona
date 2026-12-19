import type { VectorIndex, VectorScope } from './vector/store.js';
import type { ChunkSource } from './db/chunk_store.js';
import type { KnowledgeEntry } from '../core/learn.js';
import type { SearchMode } from '../core/search_mode.js';
import type { RetrievalTraceSink } from './retrieval_trace.js';
import { LOOKUP_SCOPES, LOOKUP_SCOPE_NAMES, LOOKUP_KINDS, lineHits, type LookupKind, type LookupScope, type LookupScopeName, type MemoryHit, type HitLine } from './lookup_hit.js';
import type { RecordsDb } from './db/store.js';
import type { RecallPointer } from './recall_store.js';
export { LOOKUP_SCOPES, LOOKUP_SCOPE_NAMES, LOOKUP_KINDS, lineHits };
export type { LookupScope, LookupScopeName, LookupKind, MemoryHit, HitLine };
export interface ChatAttachmentRow {
    kind: 'image' | 'text' | 'file';
    name: string;
    caption?: string;
}
export interface ChatAnchor {
    id?: string;
    at: string;
    role: 'user' | 'persona';
    text: string;
}
export interface ChatRow extends ChatAnchor {
    attachments?: ChatAttachmentRow[];
}
export interface ChatSource {
    all(): ChatRow[];
    search?(query: string, options?: {
        since?: string;
        until?: string;
        limit?: number;
        order?: 'relevance' | 'oldest' | 'recent';
    }): ChatRow[];
    recent?(limit: number): ChatRow[];
    range?(since?: string, until?: string, limit?: number): ChatRow[];
    around?(anchor: ChatAnchor, before: number, after: number): ChatRow[];
    byKeys?(keys: string[]): ChatRow[];
}
export interface EventRow {
    id?: string;
    at: string;
    from?: string;
    title: string;
    what: string;
    stance?: string;
    entities?: string[];
    repeatOf?: string;
    weight?: number;
}
export interface PersonTermRow {
    id: string;
    text: string;
    why: string;
    basedOn: string[];
    hits: number;
    firstAt: string;
    lastAt: string;
    supersededBy?: string;
}
export interface PersonImpressionRow extends PersonTermRow {
    kind: string;
    weight: number;
    closed?: boolean;
    forgottenAt?: string;
    quotes?: Array<{
        chatId: string;
        quote: string;
        at: string;
    }>;
    audit?: {
        status: 'pending' | 'active' | 'rejected' | 'disputed' | 'superseded';
        claim: string;
    };
}
export interface PersonRow {
    name: string;
    role: string;
    relation: {
        stage: string;
        familiarity: number;
        closeness: number;
        trust: number;
        tension: number;
        why: string;
        at: string;
    };
    impressions: PersonImpressionRow[];
    facts?: import('./fact_view.js').FactViewEntry[];
    terms: PersonTermRow[];
    selfTerms: PersonTermRow[];
    selfRefs?: PersonTermRow[];
}
export interface MindRow {
    id?: string;
    kind: string;
    text: string;
    why: string;
    firstAt: string;
    lastAt: string;
    weight?: number;
    hits: number;
    spokenAt?: string;
    mentionCount?: number;
    supersededBy?: string;
}
export interface SubjectiveRow {
    at: string;
    key: string;
    value: string;
    label?: string;
    basedOn?: string[];
    source?: string;
}
export interface SubjectiveSource {
    current(): Record<string, SubjectiveRow>;
    search?(query: string, limit: number): SubjectiveRow[];
}
export interface FileRowLike {
    id: string;
    name: string;
    mime: string;
    bytes: number;
    path: string;
    at: string;
    caption?: string;
    excerpt?: string;
    context?: string;
}
export interface ReasoningRow {
    at: string;
    text: string;
    trigger?: string;
    said?: string;
}
export interface ReasoningSource {
    rows(options: {
        limit: number;
        oldest?: boolean;
        since?: string;
        until?: string;
    }): ReasoningRow[];
    search?(query: string, options?: {
        since?: string;
        until?: string;
        limit?: number;
    }): ReasoningRow[];
}
export interface LookupRequest {
    scope?: LookupScope | 'all';
    kinds?: LookupKind[];
    selfFacts?: boolean;
    sourceScope?: string;
    personId?: string;
    audience?: 'owner' | 'guest' | 'public';
    query?: string;
    since?: string;
    until?: string;
    limit?: number;
    order?: 'recent' | 'oldest';
    lexicalOnly?: boolean;
    vector?: Float32Array;
    ids?: string[];
    onFiles?: (rows: FileRowLike[]) => void;
}
export interface LookupDeps {
    chat: ChatSource;
    chunks?: ChunkSource;
    records?: RecordsDb;
    statements?: import('./db/statement_store.js').StatementStore;
    events: import('./lookup_source.js').EventSource;
    subjective: SubjectiveSource;
    person?: () => PersonRow | undefined;
    facts?: import('./fact_view.js').FactView;
    factLabels?: import('./fact_labels.js').FactLabelStore;
    mind?: () => MindRow[];
    files?: () => FileRowLike[];
    knowledge?: () => KnowledgeEntry[];
    knowledgeGet?: (id: string) => KnowledgeEntry | undefined;
    think?: ReasoningSource;
    summary?: import('./summary_index.js').SummaryIndex;
    chatById?: (id: string) => ChatRow | undefined;
    onMindHit?: (ids: string[]) => void;
    onTrace?: RetrievalTraceSink;
    mode?: () => SearchMode;
    vectorQuota?: () => number;
    vectors?: (scope: VectorScope) => VectorIndex | undefined;
    searchVectors?: (scope: VectorScope, vector: Float32Array, labels: Uint8Array, limit?: number) => Array<{
        key: string;
        score: number;
    }>;
    indexBuiltAt?: (scope: VectorScope) => string | undefined;
    pointers?: () => RecallPointer[];
    now?: () => number;
}
export declare const DEFAULT_LIMIT = 8;
export declare const MAX_LIMIT = 20;
export interface LookupContext {
    deps: LookupDeps;
    kind: LookupKind;
    sourceScope: string;
    personId: string;
    audience: 'owner' | 'guest' | 'public';
    selfFacts?: boolean;
    lexicalOnly?: boolean;
    query: string;
    needles: string[];
    ftsNeedles?: string[];
    limit: number;
    oldest: boolean;
    since: string | undefined;
    until: string | undefined;
    mode: SearchMode;
    vector: Float32Array | undefined;
    startedAt?: number;
    onFiles?: (rows: FileRowLike[]) => void;
}
export declare function clampLimit(raw: number | undefined): number;
export declare function inRange(at: string, since?: string, until?: string): boolean;
export declare function needlesOf(query: string): string[];
export declare function matches(text: string, needles: string[]): boolean;
export declare const HYBRID_MIN_SCORE = 0.4;
export interface Ranked<T> {
    item: T;
    key: string;
    text: string;
}
export interface RankOptions<T> {
    mode: SearchMode;
    needles: string[];
    query: string;
    vector?: Float32Array | undefined;
    index?: VectorIndex | undefined;
    limit: number;
    oldest: boolean;
    sortLexical?: (list: Ranked<T>[]) => Ranked<T>[];
}
type ScoreOf = (key: string) => number | undefined;
export declare function createScorer(index: VectorIndex | undefined, vector: Float32Array | undefined, query: string): ScoreOf | undefined;
export declare function vectorSupplement<T>(candidates: Ranked<T>[], baseKeys: ReadonlySet<string>, scoreOf: ScoreOf, max: number): Ranked<T>[];
export declare function rankEntries<T>(entries: Ranked<T>[], options: RankOptions<T>): Ranked<T>[];
