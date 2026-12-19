import type { DbHandle } from './db/connect.js';
import { type Ledger } from './db/ledger.js';
import { type LifeState } from '../core/life.js';
import { DECISION_LABEL, SOURCE_LABEL, type LifeCase, type LifeCaseCandidate, type LifeCaseSummary, type LifeBoardEntry, type LifeDecision, type LifeDecisionStep } from '../core/life_triage.js';
import type { LifeClue, WorldNews, ZoneId } from '../core/world.js';
import { type WorldStepRow } from './life_case_queries.js';
export interface LifeCaseStore {
    read(): LifeState | undefined;
    cases(): LifeCase[];
    board(now: number): LifeBoardEntry[];
    due(now: number): LifeCase | undefined;
    ensure(candidates: LifeCaseCandidate[], now: number): void;
    retire(refs: string[], reason: string, now: number): number;
    claim(ref: string, now: number): LifeCase | undefined;
    decide(input: DecideInput): LifeDecisionStep | undefined;
    noteEvidence(ref: string, titles: string[], now: number): void;
    noteInterrupt(text: string, now: number): void;
    shift(text: string, now: number): boolean;
    dropQueue(id: string, now: number): boolean;
    noteResult(query: string, titles: string[], now: number, error?: string): void;
    claimSearch(now: number, maxPerDay: number, cooldownMinutes?: number): boolean;
    claimKeep(now: number, maxPerDay: number): boolean;
    markThink(now: number): void;
    fail(now: number): void;
    trail(from: string, to: string, limit?: number): LifeDecisionStep[];
    stepsOn(date: string, limit?: number): LifeDecisionStep[];
    recentSteps(limit?: number): LifeDecisionStep[];
    worldSteps(limit?: number): WorldStepRow[];
    lastWorldStep(): WorldStepRow | undefined;
    setIsland(input: {
        day: string;
        clues: LifeClue[];
        news: WorldNews[];
    }, now: number): void;
    setNews(day: string, news: WorldNews[], tried: number, now: number): void;
    noteIslandAttempt(error: string | undefined, now: number): void;
    worldMove(input: {
        at: number;
        zone: ZoneId;
        zoneName: string;
        clueId?: string;
        doing?: string;
    }): void;
    stats(now: number): {
        state?: LifeState;
        cases: LifeCase[];
        summary: LifeCaseSummary;
        problems: string[];
    };
}
export interface DecideInput {
    ref: string;
    decision: LifeDecision;
    note: string;
    nextReviewAt?: string;
    evidenceRef?: string;
    parentRef?: string;
    now: number;
}
export declare function createLifeCaseStore(handle: DbHandle | undefined, ledger: Ledger): LifeCaseStore;
export { DECISION_LABEL, SOURCE_LABEL };
