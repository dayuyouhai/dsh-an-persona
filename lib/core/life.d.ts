import type { LifeWorldState } from './world.js';
export interface LifeQueueItem {
    id: string;
    text: string;
    at: string;
    source: 'interrupt' | 'search' | 'unfinished';
    attempts: number;
}
export interface LifeResult {
    query: string;
    titles: string[];
    at: string;
    error?: string;
}
export interface LifeCounts {
    runs: number;
    idle: number;
    searches: number;
    keeps: number;
    shifts: number;
}
export interface LifeState {
    day: string;
    queue: LifeQueueItem[];
    recentSeeds?: string[];
    lastSeedMissAt?: string;
    sinceQueue: number;
    lastResult?: LifeResult;
    lastThinkAt?: string;
    lastPlace?: string;
    lastInterruptMark?: string;
    lastSearchAt?: string;
    circuit: {
        failures: number;
        until?: string;
    };
    counts: LifeCounts;
    world?: LifeWorldState;
}
export declare const LIFE_QUEUE_LIMIT = 6;
export declare function emptyLifeState(day: string): LifeState;
export declare function cleanActivityText(raw: string, max?: number): string | undefined;
