export interface RecallLabel {
    id: string;
    query?: string;
    queryHash?: string;
    k: number;
    expected: string[];
    note?: string;
}
export interface RecallSelected {
    id?: string;
    kind?: string;
    contentHash?: string;
}
export interface RecallObservation {
    queryHash: string;
    at?: string;
    selected: RecallSelected[];
}
export interface RecallCaseResult {
    id: string;
    query: string;
    k: number;
    expected: string[];
    matched: string[];
    missed: string[];
    recall: number;
    anyHit: boolean;
    traces: number;
    observedAt?: string;
    unobserved: boolean;
}
export interface RecallReport {
    labels: number;
    traces: number;
    observed: number;
    unobserved: number;
    positiveObserved: number;
    negativeObserved: number;
    meanRecall: number;
    meanAnyHit: number;
    negativePass: number;
    negativeTotal: number;
    cases: RecallCaseResult[];
}
export declare function evaluateRecall(labels: RecallLabel[], observations: RecallObservation[]): RecallReport;
export declare function queryHash(labelQuery: string): string;
