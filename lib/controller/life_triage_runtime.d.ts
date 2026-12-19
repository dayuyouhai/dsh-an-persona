import type { LifeSettings } from '../config/schema.js';
import type { FeedInput, PipelineResult } from './pipeline_types.js';
import type { LifeSearchRuntime } from './life_search.js';
import type { LifeCaseStore } from '../memory/life_case_store.js';
import type { LifeState } from '../core/life.js';
import type { LifeStateView } from '../core/life_state.js';
import type { LifePlanOp, PlanApplyReport } from '../core/life_plan.js';
import type { LifeStateApplyContext, LifeStateApplyReport, LifeStateRuntime } from './life_state_runtime.js';
import type { LifePatch } from '../core/life_state.js';
import type { LifeCase, LifeBoardEntry } from '../core/life_triage.js';
import type { LifeCaseSelection } from './life_case_seeds.js';
export interface LifeRuntimeDeps {
    store: LifeCaseStore;
    settings: () => LifeSettings;
    feed: (input: FeedInput) => Promise<PipelineResult>;
    candidates: (state?: LifeState) => LifeCaseSelection;
    lastTalkAt: () => string | undefined;
    search?: LifeSearchRuntime;
    lifeState?: LifeStateRuntime;
    now?: () => number;
    onTrace?: (line: string) => void;
}
export type LifeGateCode = 'ready' | 'off' | 'no-talk' | 'no-case' | 'talk-gap' | 'think-gap' | 'schedule' | 'circuit';
export interface LifeGate {
    code: LifeGateCode;
    at?: string;
}
export interface LifeStats {
    enabled: boolean;
    thinkMinutes: number;
    quiet: {
        active: boolean;
        from: string;
        to: string;
        resumeAt?: string;
    };
    cases: LifeCase[];
    summary: ReturnType<LifeCaseStore['stats']>['summary'];
    trail: ReturnType<LifeCaseStore['trail']>;
    recentTrail: ReturnType<LifeCaseStore['recentSteps']>;
    problems: string[];
    gate: LifeGate;
    state?: LifeState;
    now?: LifeStateView;
    world?: import('../core/world.js').WorldView;
}
export interface LifeRuntime {
    due(): boolean;
    dueAt(): number | undefined;
    think(): Promise<'ran' | 'skipped'>;
    board(): LifeBoardEntry[];
    noteInterrupt(text: string): void;
    dryRun(): {
        scene: string[];
        note?: string;
    };
    shift(text: string): boolean;
    dropQueue(id: string): boolean;
    stats(): LifeStats;
    todayPrompt(limit?: number): string[];
    stateView(now?: number): LifeStateView;
    statePrompt(now?: number): string[];
    stateApply(patches: LifePatch[], context: LifeStateApplyContext): LifeStateApplyReport;
    statePlanApply(ops: LifePlanOp[], atMs?: number): PlanApplyReport;
    stateProblems(): string[];
    worldBeat?(beat: {
        world?: unknown;
        island?: unknown;
    }, at?: number): void;
    prepareIsland?(): Promise<void>;
    islandBoard?(at?: number): import('../core/world.js').IslandBoard;
    worldView?(): import('../core/world.js').WorldView | undefined;
    tasteNow?(): import('../core/world.js').WorldTaste;
}
export declare function createLifeRuntime(deps: LifeRuntimeDeps): LifeRuntime;
