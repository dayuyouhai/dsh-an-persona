import type { MindEntry, MindKind } from './mind.js';
export declare const CLUSTER_DISTANCE = 20;
export declare const USED_COOLDOWN_MS: number;
export declare const RIPE_HITS_THOUGHT = 3;
export declare const RIPE_HOURS_THOUGHT = 24;
export declare const RIPE_HITS_STANCE = 5;
export declare const RIPE_DAYS_STANCE = 7;
export declare function clusterHeadOf(entry: MindEntry): string;
export declare function usedRecently(entry: MindEntry, now: number): boolean;
export interface LiveCluster {
    headId: string;
    entries: MindEntry[];
    kinds: MindKind[];
    independentHits: number;
    hits: number;
    firstAt: string;
    threadFirstAt?: string;
}
export declare function liveClusters(entries: MindEntry[]): LiveCluster[];
export declare function actingHeadOf(entries: MindEntry[], entry: MindEntry): string | null;
export declare function clusterOf(entries: MindEntry[], text: string, kind: MindKind): string | undefined;
export declare function isRipeCluster(cluster: LiveCluster, now: number): boolean;
export declare function ripeClusters(entries: MindEntry[], now: number): LiveCluster[];
export declare function normalizeCluster(entries: MindEntry[], headId: string): MindEntry[];
