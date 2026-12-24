import { type LearnSeriesView, type LearnTopic, type LearnTopicBoard, type LearnTopicStopReason, type LearnTopicView } from '../../core/learn_topic.js';
import type { Ledger } from '../../memory/db/ledger.js';
export { noteSourceMiss, parkTopic, resetSourceMisses, reviveParked, seriesBudget } from './learn_topic_revive.js';
export type TopicOutcome = 'progress' | 'stalled' | 'error';
export interface TopicEvidence {
    answered?: string[];
    newQuestions?: string[];
}
export type TopicPick = {
    kind: 'topic';
    topic: LearnTopic;
} | {
    kind: 'new';
    reason: 'empty' | 'below-min' | 'blocked';
    blockedDomains: string[];
    blockedSeries: string[];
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
    threadHeadId?: string;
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
export declare function pickTopic(board: LearnTopicBoard, now: number, options?: {
    allowNew?: boolean;
}): TopicPick;
export declare function addTopic(board: LearnTopicBoard, draft: NewTopicDraft, now: number, options?: {
    ignoreSeriesBudget?: boolean;
}): LearnTopic | undefined;
export declare function linkTopic(board: LearnTopicBoard, topicId: string, headId: string, question: string, now: number): boolean;
export declare function sameQuestion(left: string, right: string): boolean;
export declare function topicFromKeyword(keyword: string, now: number): NewTopicDraft | undefined;
export declare function settleTopic(board: LearnTopicBoard, topicId: string, outcome: TopicOutcome, now: number, evidence?: TopicEvidence): TopicSettlement | undefined;
export declare function touchTopic(board: LearnTopicBoard, topicId: string, now: number): void;
export declare function markTopicDigest(board: LearnTopicBoard, topicId: string, digestId: string | undefined, error: string | undefined, now: number): void;
export declare function pruneBoard(board: LearnTopicBoard): void;
export declare function boardStatus(board: LearnTopicBoard): {
    topics: LearnTopicView[];
    series: LearnSeriesView[];
};
