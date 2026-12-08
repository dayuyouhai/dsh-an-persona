import type { DebugEntry } from '../memory/debug_log.js';
export interface WakeTrace {
    at: string;
    kind: 'skip' | 'run' | 'error';
    reason?: string;
    quietMs?: number;
}
export interface WakeDeps {
    enabled: () => boolean;
    wakeEnabled?: () => boolean;
    idleMinutes: () => number;
    lastTalkAt: () => string | undefined;
    hasWork: (lastTalkAt: string) => boolean;
    retry: () => boolean;
    maxRetries: () => number;
    watermarkAt: () => string;
    run: (context: {
        quietMs: number;
        kind?: 'check' | 'remind';
    }) => Promise<void>;
    onTrace?: (entry: WakeTrace) => void;
    now?: () => number;
}
export interface WakeStats {
    checks: number;
    runs: number;
    failures: number;
    consecutiveFailures: number;
    lastCheckAt: string | null;
    lastRunAt: string | null;
    lastSkip: string | null;
}
export interface WakeScheduler {
    tick(): Promise<void>;
    stats(): WakeStats;
    poke(): Promise<'ran' | 'skipped'>;
}
export declare function toDebugEntry(entry: WakeTrace): DebugEntry | undefined;
export declare function createWakeScheduler(deps: WakeDeps): WakeScheduler;
export declare function inSpeakCooldown(lastWakeAt: string | undefined, nowMs: number, intervalMinutes: number): boolean;
