import type { RecordsDb } from './db/store.js';
export interface GrowthEntry {
    text: string;
    why: string;
    firstAt: string;
    appliedAt: string;
    refs?: string[];
    source?: 'drift' | 'mind';
    by?: 'owner' | 'self';
}
export declare const MAX_GROWTH = 12;
export declare function mergeGrowth(list: GrowthEntry[], input: {
    text: string;
    why: string;
    firstAt?: string;
    refs?: string[];
    source?: 'drift' | 'mind';
    by?: 'owner' | 'self';
}, now?: string): GrowthEntry[];
export declare function growthLine(list: GrowthEntry[], limit?: number): string;
export interface GrowthSnapshot {
    version: number;
    at: string;
    reason: string;
    scope?: 'full' | 'removed';
    entries: GrowthEntry[];
}
export interface GrowthSnapshotView {
    version: number;
    at: string;
    reason: string;
    scope: 'full' | 'removed';
    count: number;
    entries: Array<{
        text: string;
        why: string;
    }>;
}
export interface GrowthRuntime {
    read(): GrowthEntry[];
    write(list: GrowthEntry[]): void;
    add(input: {
        text: string;
        why: string;
        firstAt?: string;
        refs?: string[];
        source?: 'drift' | 'mind';
        by?: 'owner' | 'self';
    }): {
        ok: true;
    } | {
        ok: false;
        error: string;
    };
    line(): string;
    remove(text: string): {
        ok: true;
    } | {
        ok: false;
        error: string;
    };
    rollback(version: number): {
        ok: true;
        version: number;
        entries: GrowthEntry[];
    } | {
        ok: false;
        error: string;
    };
    snapshots(): GrowthSnapshotView[];
}
export declare function createGrowthRuntime(db: RecordsDb | undefined): GrowthRuntime;
