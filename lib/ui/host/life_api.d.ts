import type { LifeState } from '../../core/life.js';
import type { LifeStateView } from '../../core/life_state.js';
import type { LifeCase, LifeCaseSummary, LifeDecisionStep } from '../../core/life_triage.js';
export interface LifePanelStats {
    enabled: boolean;
    thinkMinutes: number;
    quiet: {
        active: boolean;
        from: string;
        to: string;
        resumeAt?: string;
    };
    cases: LifeCase[];
    summary: LifeCaseSummary;
    trail: LifeDecisionStep[];
    recentTrail: LifeDecisionStep[];
    problems: string[];
    gate?: {
        code: string;
        at?: string;
    };
    state?: LifeState;
    now?: LifeStateView;
}
export interface LifePanelApi {
    stats(): LifePanelStats;
    dryRun(): {
        scene: string[];
        note?: string;
    };
    shift(text: string): boolean;
    dropQueue(id: string): boolean;
    noteInterrupt(text: string): void;
}
