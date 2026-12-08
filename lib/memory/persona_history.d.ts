import type { StateIndex } from './persona_state.js';
export interface PersonaHistoryRow {
    version: number;
    packageVersion: string;
    at: string;
    reason: string;
    note: string;
}
export declare function historyRows(index: StateIndex | undefined): PersonaHistoryRow[];
