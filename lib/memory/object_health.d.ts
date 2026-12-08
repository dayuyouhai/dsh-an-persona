import { type ObjectIndex } from './object_index.js';
export type ObjectIndexState = 'missing' | 'ready' | 'stale' | 'building' | 'failed' | 'disabled';
export interface ObjectIndexView {
    state: ObjectIndexState;
    detail: string;
    builtAt?: string;
    counts?: Record<string, number>;
}
export interface ObjectHealthOptions {
    source: string;
    out: string;
    autoBuild: boolean;
    builder?: string;
    concepts?: string;
    status?: string;
    now?: () => number;
}
export declare class ObjectIndexHealth {
    readonly index: ObjectIndex;
    private readonly source;
    private readonly statusPath;
    private readonly builder;
    private readonly concepts;
    private readonly autoBuild;
    private readonly now;
    private state;
    private detail;
    private builtAt;
    private counts;
    private lastCheck;
    private childPid;
    constructor(options: ObjectHealthOptions);
    ensureFresh(force?: boolean): void;
    usable(): boolean;
    view(): ObjectIndexView;
    close(): void;
    private startBuild;
    private readStatus;
    private dropStaleStatus;
    private writeStatus;
    private alive;
}
