import { type LearnSeriesView, type LearnTopic, type LearnTopicBoard, type LearnTopicStopReason, type LearnTopicView } from '../../core/learn_topic.js';
import type { Ledger } from '../../memory/db/ledger.js';
export type TopicOutcome = 'progress' | 'stalled' | 'error';
export type TopicPick = {
    kind: 'topic';
    topic: LearnTopic;
} | {
    kind: 'new';
    reason: 'empty' | 'below-min' | 'blocked';
    blockedDomains: string[];
    blockedSeries: string[];
    fallback?: LearnTopic;
} | {
    kind: 'park';
    topic: LearnTopic;
    reason: LearnTopicStopReason;
} | {
    kind: 'idle';
    reason: string;
};
export interface NewTopicDraft {
    label: string;
    question: string;
    seriesLabel: string;
    domain: string;
    tags: string[];
    openQuestions: string[];
}
export interface TopicSettlement {
    topic: LearnTopic;
    close?: LearnTopicStopReason;
    midDigest: boolean;
}
export declare function normalizeBoard(raw: unknown): LearnTopicBoard;
export declare function loadTopicBoard(ledger: Ledger): LearnTopicBoard;
export declare function saveTopicBoard(ledger: Ledger, board: LearnTopicBoard): LearnTopicBoard;
export declare function seriesDepth(board: LearnTopicBoard, seriesId: string): number;
export declare function blockedDomains(board: LearnTopicBoard, now: number): string[];
export declare function blockedSeries(board: LearnTopicBoard): string[];
export declare function pickTopic(board: LearnTopicBoard, now: number): TopicPick;
export declare function addTopic(board: LearnTopicBoard, draft: NewTopicDraft, now: number, options?: {
    ignoreSeriesBudget?: boolean;
}): LearnTopic | undefined;
export declare function topicFromKeyword(keyword: string, now: number): NewTopicDraft | undefined;
export declare function settleTopic(board: LearnTopicBoard, topicId: string, outcome: TopicOutcome, now: number): TopicSettlement | undefined;
export declare function parkTopic(board: LearnTopicBoard, topicId: string, reason: LearnTopicStopReason, now: number): LearnTopic | undefined;
export declare function noteSourceMiss(board: LearnTopicBoard, topicId: string, query: string, now: number): TopicSettlement | undefined;
export declare function resetSourceMisses(board: LearnTopicBoard, topicId: string): void;
export declare function reviveParked(board: LearnTopicBoard, now: number, opts: {
    source: boolean;
    quota: boolean;
}): number;
export declare function markTopicDigest(board: LearnTopicBoard, topicId: string, digestId: string | undefined, error: string | undefined, now: number): void;
export declare function pruneBoard(board: LearnTopicBoard): void;
export declare function boardStatus(board: LearnTopicBoard): {
    topics: LearnTopicView[];
    series: LearnSeriesView[];
};
