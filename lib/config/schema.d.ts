import { LIFE_DEFAULTS, LIFE_NUMBER_LIMITS, resolveLifeSettings, type LifeSettings } from './life.js';
export { LIFE_DEFAULTS, LIFE_NUMBER_LIMITS, resolveLifeSettings };
export type { LifeSettings };
export type TraceLevel = 'off' | 'basic' | 'full';
export interface PersonaConfig {
    persona: {
        active: boolean;
    };
    wake: WakeSettings;
    life: LifeSettings;
    platform: {
        connected: boolean;
    };
    debug: {
        traceLevel: TraceLevel;
        ringSize: number;
        heartbeatMs: number;
    };
    search: SearchSettings;
    dataDir: string;
}
export type { SearchMode } from '../core/search_mode.js';
export interface SearchSettings {
    mode: import('../core/search_mode.js').SearchMode;
}
export declare const SEARCH_DEFAULTS: SearchSettings;
export declare function resolveSearchSettings(_raw: unknown): SearchSettings;
export interface WakeSettings {
    enabled: boolean;
    idleMinutes: number;
    speak: boolean;
    imagine: boolean;
    imagineRate: number;
    mindImagineRate: number;
    retry: boolean;
    maxRetries: number;
    remindGapMinutes: number;
    remindMaxTimes: number;
}
export interface DiarySettings {
    enabled: boolean;
}
export declare const DIARY_DEFAULTS: DiarySettings;
export declare function resolveDiarySettings(raw: unknown): DiarySettings;
export declare const WAKE_NUMBER_LIMITS: {
    readonly idleMinutes: {
        readonly min: 5;
        readonly max: 720;
    };
    readonly imagineRate: {
        readonly min: 0;
        readonly max: 50;
    };
    readonly mindImagineRate: {
        readonly min: 0;
        readonly max: 50;
    };
    readonly maxRetries: {
        readonly min: 0;
        readonly max: 10;
    };
    readonly remindGapMinutes: {
        readonly min: 1;
        readonly max: 120;
    };
    readonly remindMaxTimes: {
        readonly min: 1;
        readonly max: 10;
    };
};
export declare const WAKE_DEFAULTS: WakeSettings;
export declare function resolveWakeSettings(raw: unknown): WakeSettings;
export declare const DEFAULTS: PersonaConfig;
export declare const Config: unknown;
export declare const schemaLoaded: boolean;
export declare function resolveConfig(raw: unknown): PersonaConfig;
