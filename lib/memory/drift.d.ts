import type { SettingsStore } from '../core/settings.js';
export type ObservationStatus = 'observing' | 'rejected';
export interface Observation {
    text: string;
    why: string;
    firstAt: string;
    lastAt: string;
    refs: string[];
    status: ObservationStatus;
    decidedAt?: string;
}
export interface ObservationView {
    text: string;
    why: string;
    firstAt: string;
    refs: string[];
}
export interface DriftSettings {
    enabled: boolean;
    maxGrowth: number;
}
export declare const DRIFT_DEFAULTS: DriftSettings;
export declare const MAX_GROWTH_SETTING = 12;
export declare function clampMaxGrowth(value: unknown): number;
export declare function readDriftSettings(settings: SettingsStore): DriftSettings;
export declare const MAX_OBSERVE = 3;
export declare const MAX_OBSERVE_TEXT = 24;
export interface ObservationInput {
    text: string;
    why: string;
    refs?: string[];
}
export declare function mergeObservation(list: Observation[], input: ObservationInput, now?: string): {
    list: Observation[];
    added: boolean;
};
export declare function findObservation(list: Observation[], text: string): Observation | undefined;
export declare function takeObservation(list: Observation[], text: string): {
    observation?: Observation;
    list: Observation[];
};
export declare function rejectObservation(list: Observation[], text: string, now?: string): {
    list: Observation[];
    rejected: boolean;
};
export declare function observationViews(list: Observation[]): ObservationView[];
export declare function driftReport(input: {
    advanced: boolean;
    enabled: boolean;
    observed: boolean;
    observations: Observation[];
}): string;
