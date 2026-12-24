import type { RetrievalTrace } from './retrieval_trace.js';
import type { JsonlStore } from './store.js';
import type { SettingsStore } from '../core/settings.js';
export declare const DEBUG_KINDS: readonly ["turn", "consolidate", "wake", "learn", "recall", "api", "action", "subplugin", "event", "lifecycle", "error"];
export type DebugKind = typeof DEBUG_KINDS[number];
export declare const DEBUG_KIND_LABELS: Record<DebugKind, string>;
export declare const BEHAVIOR_KINDS: readonly ["api", "action", "subplugin", "event", "lifecycle"];
export type BehaviorKind = typeof BEHAVIOR_KINDS[number];
export interface DebugEntry {
    at: string;
    kind: DebugKind;
    traceId?: string;
    trigger?: string;
    name?: string;
    ok?: boolean;
    status?: number;
    detail?: string;
    plugin?: string;
    input?: string;
    scope?: string;
    history?: number;
    recalled?: number;
    system?: string;
    model?: string;
    sent?: string;
    raw?: string;
    reasoning?: string;
    reasoningChars?: number;
    action?: string;
    segments?: string[];
    reason?: string;
    ms?: number;
    recallTrace?: RetrievalTrace;
}
export interface DebugFile {
    name: string;
    bytes: number;
}
export interface DebugStatus {
    enabled: boolean;
    bytes: number;
    files: DebugFile[];
    maxBytes: number | null;
}
export interface DebugLog {
    enabled(): boolean;
    setEnabled(value: boolean): boolean;
    write(entry: DebugEntry): void;
    recent(limit: number, kind?: DebugKind): DebugEntry[];
    status(): DebugStatus;
    clear(): {
        removed: number;
        bytes: number;
    };
}
export declare function flushBootNotes(deps: {
    trace: (message: string) => void;
    log: DebugLog;
}, notes: string[]): void;
export declare function writeBehavior(debug: Pick<DebugLog, 'write'> | undefined, kind: BehaviorKind, fields: {
    name: string;
    ok?: boolean;
    status?: number;
    detail?: string;
    plugin?: string;
    ms?: number;
}): void;
export declare const DEBUG_DEFAULT_ENABLED = false;
export interface DebugLogOptions {
    dir: string;
    store: JsonlStore;
    now: () => Date;
    settings: SettingsStore;
}
export declare function createDebugLog(options: DebugLogOptions): DebugLog;
