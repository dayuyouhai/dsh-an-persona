import type { SettingsStore } from '../../core/settings.js';
import { MAX_SEARCH_ROUNDS, MIN_SEARCH_ROUNDS } from '../../core/search_rounds.js';
import { MAX_EVIDENCE_ITEMS, MIN_EVIDENCE_ITEMS } from '../../core/evidence_limits.js';
export declare const MIN_VECTOR_QUOTA = 0;
export declare const MAX_VECTOR_QUOTA = 5;
export declare const DEFAULT_VECTOR_QUOTA_SETTING = 2;
export interface SearchRoundsSettings {
    maxRounds: number;
    vectorQuota: number;
    evidenceMin: number;
    evidenceMax: number;
    objectRouter: ObjectRouterMode;
}
export declare const OBJECT_ROUTER_MODES: readonly ["off", "shadow", "on"];
export type ObjectRouterMode = (typeof OBJECT_ROUTER_MODES)[number];
export { MAX_SEARCH_ROUNDS, MIN_SEARCH_ROUNDS, MAX_EVIDENCE_ITEMS, MIN_EVIDENCE_ITEMS };
export declare const SEARCH_ROUNDS_DEFAULTS: SearchRoundsSettings;
export declare function resolveSearchRounds(raw: unknown): SearchRoundsSettings;
export interface SearchRoundsStore {
    current(): SearchRoundsSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: SearchRoundsSettings;
    };
}
export declare function createSearchRoundsStore(options: {
    settings: SettingsStore;
    fallback?: SearchRoundsSettings;
}): SearchRoundsStore;
