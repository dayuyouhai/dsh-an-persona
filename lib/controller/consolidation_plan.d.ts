import type { Watermark } from '../memory/watermark.js';
import type { ConsolidationRunnerDeps, MaybeRunOptions } from './consolidation_batch.js';
export declare function clampMaxTurns(value: number | undefined): number;
export declare const SEGMENT_GAP_MINUTES = 20;
export declare function clampIntervalMinutes(value: number | undefined): number;
export interface BatchPlan {
    scope: string;
    wm: Watermark;
    pending: Array<{
        id?: string;
        at: string;
        role: 'user' | 'persona';
        text: string;
    }>;
    endIndex: number;
    boundary: 'end' | 'gap' | 'mark' | 'cap' | 'safety' | 'force' | 'flush' | 'reunion' | 'repair' | 'silent';
    startup: boolean;
}
export interface PlanContext {
    deps: ConsolidationRunnerDeps;
    wmFor: (scope: string) => Watermark | undefined;
    chatFor: (scope: string) => ConsolidationRunnerDeps['chat'] | undefined;
    now: () => number;
    lastRunAt: Map<string, number>;
    auditedScopes: Set<string>;
    bootAt: number;
}
export interface Planner {
    orderedScopes(options: MaybeRunOptions): string[];
    planFor(scope: string, maxTurns: number, maxIntervalMs: number, options: MaybeRunOptions): BatchPlan | undefined;
}
export declare function createPlanner(ctx: PlanContext): Planner;
