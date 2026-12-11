import type { TraceLevel } from '../config/schema.js';
import type { TriggerSource } from '../core/mode.js';
export type TraceTrigger = TriggerSource | 'followup';
export type TraceKind = TraceTrigger | 'learn' | 'api' | 'action' | 'subplugin' | 'event' | 'lifecycle';
export interface GatingTrace {
    passed: boolean;
    rule: string;
    reason?: string;
}
export interface FsmTrace {
    from: string;
    to: string;
    rule: string;
}
export interface ReplyTrace {
    action: 'reply' | 'skip';
    score: number;
    reason: string;
}
export interface LlmTrace {
    ms: number;
    attempts: number;
    outcome: 'ok' | 'timeout' | 'invalid' | 'skipped';
    implementation?: string;
    model?: string;
    tokensIn?: number;
    tokensOut?: number;
    note?: string;
    system?: string;
    user?: string;
    why?: string;
    raw?: string;
    reasoning?: string;
    reasoningChars?: number;
    history?: number;
}
export interface GuardTrace {
    name: string;
    verdict: 'pass' | 'reject';
    reason?: string;
}
export interface ActionTrace {
    kind: 'silent' | 'speak';
    segments?: number;
    chars?: number;
}
export interface MemoryTrace {
    appended?: string[];
    stateVersion?: number;
}
export interface RecallTrace {
    relevant: number;
    recent: number;
    slots?: number;
    coverage?: Record<string, string>;
    items?: number;
    gaps?: number;
    tokens?: number;
    note?: string;
}
export interface ErrorTrace {
    where: string;
    message: string;
}
export interface BehaviorTrace {
    name: string;
    ok?: boolean;
    status?: number;
    detail?: string;
    ms?: number;
    plugin?: string;
}
export interface TraceRecord {
    id: string;
    ts: string;
    sessionId?: string;
    trigger: TraceKind;
    kind?: string;
    kindLabel?: string;
    input?: string;
    proposalId?: string;
    gating?: GatingTrace;
    fsm?: FsmTrace;
    reply?: ReplyTrace;
    llm?: LlmTrace;
    guards?: GuardTrace[];
    action?: ActionTrace;
    behavior?: BehaviorTrace;
    memory?: MemoryTrace;
    recall?: RecallTrace;
    error?: ErrorTrace;
}
export type TraceDraft = Partial<TraceRecord> & Pick<TraceRecord, 'id' | 'ts' | 'trigger'>;
export interface TracerOptions {
    level: TraceLevel;
    ringSize: number;
}
export interface TracerStats {
    level: TraceLevel;
    size: number;
    capacity: number;
    dropped: number;
    total: number;
}
export declare class Tracer {
    #private;
    constructor(options: TracerOptions);
    get level(): TraceLevel;
    begin(trigger: TraceTrigger, sessionId?: string): TraceDraft;
    commit(draft: TraceDraft): TraceRecord | undefined;
    snapshot(limit?: number): TraceRecord[];
    clear(): void;
    stats(): TracerStats;
}
