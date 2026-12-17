import type { RecallSample, RecallSampleOptionRole } from './recall_samples.js';
export interface CalibrationOption {
    key: string;
    text: string;
    at: string;
    role: RecallSampleOptionRole;
}
export interface CalibrationQuestion {
    id: string;
    kind: 'A' | 'B';
    query: string;
    queryAt: string;
    queryHash: string;
    origin: 'live' | 'backfill';
    options: CalibrationOption[];
}
type LabelLookup = ReadonlyMap<string, string> | ReadonlySet<string>;
export declare function buildCalibrationQuestions(samples: RecallSample[], labels: LabelLookup): CalibrationQuestion[];
export {};
