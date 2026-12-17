import type { FactSlotId } from './fact_expr.js';
import type { DbHandle } from './db/connect.js';
export declare const SELF_FACT_KEYS: readonly ["name_origin", "nickname", "birthday", "address", "appearance", "voice", "temper", "boundary", "liking", "dislike", "fear"];
export type SelfFactKey = (typeof SELF_FACT_KEYS)[number];
export declare const SELF_FACT_LABELS: Record<SelfFactKey, string>;
export declare const FACT_SLOT_LABELS: Record<FactSlotId, string>;
export declare function isFactLabelKey(key: string): boolean;
export declare function defaultLabelsFor(key: string): string[];
export declare const FACT_LABEL_DEFAULTS: {
    self: Record<SelfFactKey, string[]>;
    slot: Record<FactSlotId, string[]>;
};
export declare function cleanFactLabels(value: unknown): string[];
export interface FactLabelRow {
    key: string;
    labels: string[];
}
export interface FactLabelStore {
    get(key: string): string[];
    labelsFor(key: string): string[];
    learned(key: string): string[];
    learnedAll(): FactLabelRow[];
    merge(key: string, labels: unknown): string[];
    replace(key: string, labels: unknown): boolean;
}
export declare function createFactLabelStore(handle: DbHandle | undefined): FactLabelStore;
