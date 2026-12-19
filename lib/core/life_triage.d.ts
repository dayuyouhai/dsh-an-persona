export type LifeCaseSource = 'queue' | 'mind' | 'learn' | 'chat';
export type LifeCaseState = 'inbox' | 'active' | 'waiting' | 'done' | 'settled' | 'superseded';
export type LifeDecision = 'advance' | 'verify' | 'connect' | 'defer' | 'complete' | 'settle';
export interface LifeCase {
    ref: string;
    source: LifeCaseSource;
    text: string;
    state: LifeCaseState;
    openedAt: string;
    lastTouchedAt: string;
    nextReviewAt?: string;
    priority: number;
    reviewCount: number;
    lastDecision?: LifeDecision;
    decisionNote?: string;
    evidenceRef?: string;
    parentRef?: string;
}
export interface LifeCaseCandidate {
    ref: string;
    source: LifeCaseSource;
    text: string;
    at: string;
    priority: number;
    kind?: string;
}
export interface TriageIntent {
    decision: LifeDecision;
    next?: string;
    note?: string;
    query?: string;
    targetRef?: string;
    waitFor?: string;
    nextAt?: string;
}
export interface LifeCaseSummary {
    total: number;
    due: number;
    inbox: number;
    active: number;
    waiting: number;
    done: number;
    settled: number;
    superseded: number;
    todayDecisions: number;
    newToday: number;
}
export interface LifeBoardEntry {
    ref: string;
    state: 'inbox' | 'active' | 'waiting' | 'done';
    text: string;
    at: string;
    nextReviewAt?: string;
}
export interface LifeDecisionStep {
    id: string;
    at: string;
    caseRef: string;
    source: LifeCaseSource | '';
    text: string;
    decision: LifeDecision | '';
    fromState: LifeCaseState | '';
    toState: LifeCaseState | '';
    note: string;
    nextReviewAt: string;
    legacy?: boolean;
    activity?: string;
    ref?: string;
    result?: string;
    kind?: string;
    place?: string;
}
export declare const DECISION_LABEL: Record<LifeDecision, string>;
export declare const STATE_LABEL: Record<LifeCaseState, string>;
export declare const SOURCE_LABEL: Record<LifeCaseSource, string>;
export declare function isOpenState(state: LifeCaseState): boolean;
export declare function forcedDecision(c: LifeCase, now: number): LifeDecision | undefined;
export declare function nextReviewAfter(decision: LifeDecision, now: number, explicit?: string): string | undefined;
