import type { LearnTopicTag } from '../../core/learn.js';
import { type LearnTopic, type LearnTopicBoard, type LearnTopicStatus } from '../../core/learn_topic.js';
import type { Ledger } from '../../memory/db/ledger.js';
export declare const KEYWORD_DOMAIN = "\u56FA\u5B9A\u5173\u952E\u8BCD";
export interface KeywordTopicSeed {
    label: string;
    tag: LearnTopicTag;
    created: boolean;
    status: LearnTopicStatus;
    retired: boolean;
}
export declare function normalizeKeyword(raw: unknown): string;
export declare function keywordOfTopic(topic: LearnTopic): string | undefined;
export declare function findKeywordTopic(board: LearnTopicBoard, word: string): LearnTopic | undefined;
export declare function keywordTopicTag(topic: LearnTopic): LearnTopicTag;
export declare function seedKeywordTopics(board: LearnTopicBoard, keywords: string[], now: number): {
    created: LearnTopic[];
    waiting: string[];
};
export declare function ensureKeywordTopic(ledger: Ledger, rawWord: string, now: number): KeywordTopicSeed | undefined;
