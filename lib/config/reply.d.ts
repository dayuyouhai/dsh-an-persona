export type ReplyMode = 'always' | 'mood';
export interface ReplySettings {
    mode: ReplyMode;
    ownerMood: boolean;
    maxConsecutiveIgnores: number;
}
export interface ReplyState {
    consecutiveIgnores: number;
    lastDecisionAt?: string;
    lastReason?: string;
}
export interface ReplyDecision {
    action: 'reply' | 'skip';
    score: number;
    reason: string;
}
export declare const REPLY_DEFAULTS: ReplySettings;
export declare function resolveReplySettings(input: unknown): ReplySettings;
