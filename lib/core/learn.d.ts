import type { LearnMergeAudit } from './learn_merge.js';
import type { SearchOutcome } from './search_types.js';
export interface KnowledgeSourceLink {
    title: string;
    url: string;
}
export interface KnowledgeSource {
    kind: 'attachment' | 'url' | 'text' | 'search' | 'local' | 'digest';
    name: string;
    ref?: string;
    url?: string;
    path?: string;
    keyword?: string;
    sources?: KnowledgeSourceLink[];
    at?: string;
}
export interface KnowledgeEntry {
    id: string;
    at: string;
    title: string;
    content: string;
    insight?: string;
    idea?: string;
    usage?: string;
    tags: string[];
    source: KnowledgeSource;
    kind?: 'entry' | 'digest';
    seriesId?: string;
    seriesLabel?: string;
    topicId?: string;
    topicLabel?: string;
    domain?: string;
    sourceRefs?: string[];
    focus?: string;
    distilledBy?: string;
    supersededBy?: string;
    droppedAt?: string;
    mergeBatchId?: string;
    mergedAt?: string;
    mergeNote?: string;
    sourceMissing?: boolean;
}
export interface KnowledgeDraft {
    title: string;
    content: string;
    insight?: string;
    idea?: string;
    usage?: string;
    tags: string[];
    kind?: 'entry' | 'digest';
    seriesId?: string;
    seriesLabel?: string;
    topicId?: string;
    topicLabel?: string;
    domain?: string;
    sourceRefs?: string[];
    sourceMissing?: boolean;
}
export interface LearnTopicTag {
    topicId: string;
    topicLabel: string;
    seriesId: string;
    seriesLabel: string;
    domain: string;
    tags: string[];
    openQuestions?: string[];
}
export interface PendingUpload {
    name: string;
    mime: string;
    bytes: Uint8Array;
}
export interface LearnRequest {
    url?: string;
    text?: string;
    search?: string;
    searchOutcome?: SearchOutcome;
    file?: string;
    upload?: PendingUpload;
    focus?: string;
    topic?: LearnTopicTag;
    target?: 'knowledge' | 'tic';
    voice?: string;
}
export type LearnSourceFailureKind = 'miss' | 'unavailable' | 'config' | 'contract';
export type LearnOutcome = {
    ok: true;
    entries: KnowledgeEntry[];
    skip?: LearnSkip;
    searchModel?: string;
    answered?: string[];
    newQuestions?: string[];
} | {
    ok: false;
    code: string;
    message: string;
    sourceKind?: LearnSourceFailureKind;
    searchModel?: string;
};
export type LearnSkipKind = 'no-new' | 'low-value' | 'off-topic' | 'no-source' | 'other';
export interface LearnSkip {
    kind: LearnSkipKind;
    why: string;
}
export type LearnFolderOutcome = {
    ok: true;
    entries: KnowledgeEntry[];
    scanned: number;
    skipped: number;
    selected: string[];
    answered?: string[];
    newQuestions?: string[];
} | {
    ok: false;
    code: string;
    message: string;
};
export interface LearnApi {
    list(limit?: number): KnowledgeEntry[];
    get(id: string): KnowledgeEntry | undefined;
    remove(id: string): boolean;
    learnNow(input: LearnRequest): Promise<LearnOutcome>;
    learnFolder(path: string, focus?: string, topic?: LearnTopicTag): Promise<LearnFolderOutcome>;
    status(): LearnStatus;
}
export interface LearnStatus {
    count: number;
    lastError?: {
        at: string;
        message: string;
    };
    recentMerges?: LearnMergeAudit[];
}
export declare const LEARN_ERROR: {
    readonly noModel: "no-model";
    readonly noSearch: "no-search";
    readonly searchFailed: "search-failed";
    readonly badFolder: "bad-folder";
    readonly emptyFolder: "empty-folder";
    readonly noSource: "no-source";
    readonly badUrl: "bad-url";
    readonly fetchFailed: "fetch-failed";
    readonly emptyPage: "empty-page";
    readonly noText: "no-text";
    readonly noTopic: "no-topic";
    readonly noAttachment: "no-attachment";
    readonly unsupportedFile: "unsupported-file";
    readonly unreadableFile: "unreadable-file";
    readonly noCaption: "no-caption";
    readonly nothingToKeep: "nothing-to-keep";
    readonly unparseable: "unparseable";
    readonly unsupportedClaim: "unsupported-claim";
    readonly storeUnavailable: "store-unavailable";
    readonly busy: "busy";
    readonly ticDisabled: "tic-disabled";
};
