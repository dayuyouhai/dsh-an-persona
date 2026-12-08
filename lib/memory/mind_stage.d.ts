import type { MindEntry, MindKind } from './mind.js';
export declare const CLUSTER_DISTANCE = 20;
export declare const USED_COOLDOWN_MS: number;
export declare function clusterHeadOf(entry: MindEntry): string;
export declare function usedRecently(entry: MindEntry, now: number): boolean;
export declare function clusterOf(entries: MindEntry[], text: string, kind: MindKind): string | undefined;
export declare function promotions(entries: MindEntry[], now: number): Array<{
    id: string;
    to: MindKind;
}>;
