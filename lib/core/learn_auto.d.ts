import type { LearnSeriesView, LearnTopicView } from './learn_topic.js';
export type LearnAutoSource = 'search' | 'local';
export interface LearnAutoSettings {
    enabled: boolean;
    intervalMinutes: number;
    keywords: string[];
    inventKeyword: boolean;
    searchEnabled: boolean;
    folderEnabled: boolean;
    localFolder: string;
}
export declare const LEARN_AUTO_DEFAULTS: LearnAutoSettings;
export declare const LEARN_AUTO_MIN_MINUTES = 10;
export declare const LEARN_AUTO_MAX_MINUTES = 1440;
export declare const LEARN_AUTO_MAX_KEYWORDS = 8;
export interface LearnAutoStatus {
    lastRunAt?: string;
    nextAt?: string;
    lastKeyword?: string;
    lastFolder?: string;
    lastSource?: LearnAutoSource;
    lastModel?: string;
    lastError?: string;
    lastTopicId?: string;
    lastTopicLabel?: string;
    sourceState?: 'ok' | 'down';
    sourceProbeAt?: string;
    sourceError?: string;
    topics?: LearnTopicView[];
    series?: LearnSeriesView[];
}
export interface LearnAutoApi {
    current(): LearnAutoSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: LearnAutoSettings;
    };
    status(): LearnAutoStatus;
}
export declare function resolveLearnAutoSettings(raw: unknown): LearnAutoSettings;
