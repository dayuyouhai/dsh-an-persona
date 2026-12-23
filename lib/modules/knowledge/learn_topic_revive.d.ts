import { type LearnTopic, type LearnTopicBoard, type LearnTopicStopReason } from '../../core/learn_topic.js';
export declare function seriesBudget(_board: LearnTopicBoard, _seriesId: string): number;
export declare function closeTopic(topic: LearnTopic, reason: LearnTopicStopReason, now: number): void;
export declare function parkTopic(board: LearnTopicBoard, topicId: string, reason: LearnTopicStopReason, now: number): LearnTopic | undefined;
export declare function noteSourceMiss(board: LearnTopicBoard, topicId: string, query: string, now: number): {
    topic: LearnTopic;
    close?: LearnTopicStopReason;
    midDigest: boolean;
} | undefined;
export declare function resetSourceMisses(board: LearnTopicBoard, topicId: string): void;
export declare function reviveTopic(topic: LearnTopic, now: number): void;
export declare function reviveParked(board: LearnTopicBoard, now: number, opts: {
    source: boolean;
    quota: boolean;
}): number;
