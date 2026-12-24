export type LearnTopicStatus = 'active' | 'parked' | 'closed';
export type LearnTopicStopReason = 'depth' | 'stalled' | 'series' | 'done' | 'migrated' | 'quota' | 'source' | 'saturated' | 'unsearchable';
export declare const RETIRED_STOP_REASONS: readonly ["depth", "series", "done", "migrated"];
export type RetiredStopReason = (typeof RETIRED_STOP_REASONS)[number];
export declare function isRetiredStopReason(reason: LearnTopicStopReason | undefined): reason is RetiredStopReason;
export interface LearnTopic {
    id: string;
    label: string;
    question: string;
    seriesId: string;
    seriesLabel: string;
    domain: string;
    tags: string[];
    status: LearnTopicStatus;
    depth: number;
    depthBudget: number;
    openQuestions: string[];
    stalled: number;
    sourceMisses: number;
    usedQueries: string[];
    createdAt: string;
    updatedAt: string;
    lastAt?: string;
    stopReason?: LearnTopicStopReason;
    heldAt?: string;
    stoppedAt?: string;
    retryAt?: string;
    revives: number;
    digestId?: string;
    digestError?: string;
    digestRetryAt?: string;
    digestAttempts?: number;
    threadHeadId?: string;
}
export interface LearnDigestTarget {
    id: string;
    label: string;
    question: string;
    seriesId: string;
    seriesLabel: string;
    domain: string;
    tags: string[];
    openQuestions: string[];
    entryIds?: string[];
    digestId?: string;
}
export interface LearnSeries {
    id: string;
    label: string;
    domain: string;
    createdAt: string;
    depthBonus?: number;
}
export interface LearnTopicRun {
    at: string;
    topicId: string;
    seriesId: string;
    domain: string;
}
export interface LearnTopicBoard {
    version: 1;
    topics: LearnTopic[];
    series: LearnSeries[];
    recent: LearnTopicRun[];
    legacyTeaMigrated?: boolean;
    legacyTeaMigratedAt?: string;
    updatedAt?: string;
}
export interface LearnTopicView {
    id: string;
    label: string;
    question: string;
    seriesId: string;
    seriesLabel: string;
    domain: string;
    tags: string[];
    status: LearnTopicStatus;
    depth: number;
    depthBudget: number;
    openQuestions: string[];
    stalled: number;
    sourceMisses: number;
    usedQueries: string[];
    stopReason?: LearnTopicStopReason;
    retryAt?: string;
    revives: number;
    digestError?: string;
    digestRetryAt?: string;
    threadHeadId?: string;
}
export interface LearnSeriesView {
    id: string;
    label: string;
    domain: string;
    depth: number;
    budget: number;
    status: 'active' | 'closed';
}
export declare const LEARN_TOPIC_POLICY: {
    readonly minActive: 2;
    readonly maxActive: 3;
    readonly topicDepth: 30;
    readonly seriesDepth: 90;
    readonly maxStalled: 2;
    readonly maxSourceMisses: 3;
    readonly sourceQueryHistory: 5;
    readonly digestEvery: 8;
    readonly quotaWindowMs: number;
    readonly quotaMinRuns: 2;
    readonly quotaShare: 0.6;
    readonly maxTopics: 60;
    readonly maxRecent: 50;
    readonly digestContentMax: 2400;
    readonly digestSideMax: 600;
    readonly digestCompressMinSource: 1200;
    readonly digestCompressRatio: 0.9;
    readonly reviveBaseMs: {
        readonly unsearchable: number;
        readonly saturated: number;
        readonly stalled: number;
        readonly quota: 0;
        readonly source: 0;
    };
    readonly digestRetryBaseMs: number;
    readonly digestRetryMaxMs: number;
};
export declare function reviveDelayMs(reason: LearnTopicStopReason): number;
export declare function reviveAtMs(topic: LearnTopic): number;
export declare function consecutiveRuns(board: LearnTopicBoard, key: 'topicId' | 'seriesId', value: string): number;
export declare function pickEligible(board: LearnTopicBoard): LearnTopic[];
export declare function emptyTopicBoard(): LearnTopicBoard;
export declare function topicView(topic: LearnTopic): LearnTopicView;
export declare function seriesView(board: LearnTopicBoard, series: LearnSeries): LearnSeriesView;
