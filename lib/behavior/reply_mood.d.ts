import type { ReplyDecision, ReplySettings } from '../config/reply.js';
export type { ReplyDecision, ReplyState } from '../config/reply.js';
export type ReplySettingsLike = ReplySettings;
export interface ReplyMoodInput {
    text: string;
    isOwner: boolean;
    isPublic: boolean;
    mentions: boolean;
    initiative: number;
    warmth: number;
    closeness: number;
    traits: string[];
    recentUserMessages: number;
    consecutiveIgnores: number;
    settings: ReplySettingsLike;
}
export declare function decideReplyMood(input: ReplyMoodInput): ReplyDecision;
