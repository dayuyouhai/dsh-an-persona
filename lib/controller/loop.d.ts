import type { EventBus } from '../core/event_bus.js';
import type { PluginContext } from '../core/types.js';
import { type TimerService } from '../core/clock.js';
import type { Tracer, TraceTrigger } from '../tracing/tracer.js';
export type LoopVia = 'timer' | 'fallback' | 'stopped';
export interface LoopOptions {
    heartbeatMs: number;
    traceHeartbeat?: boolean;
}
export interface LoopStats {
    ticks: number;
    lastAt: string | null;
}
export interface LoopHandle {
    readonly running: boolean;
    readonly via: LoopVia;
    tick(trigger?: TraceTrigger, sessionId?: string): string | undefined;
    stats(): LoopStats;
    stop(): void;
}
export declare function getTimer(ctx: PluginContext): TimerService | undefined;
export declare function startLoop(ctx: PluginContext, tracer: Tracer, bus: EventBus, options: LoopOptions): LoopHandle;
