import type { DbHandle } from './db/connect.js';
import type { PersonaProfile } from './presets.js';
import type { PersonaLaw } from './law.js';
export interface PersonaCore {
    stance: string;
    law: PersonaLaw;
}
export interface PersonaPeripheral {
    initiative: number;
    warmth: number;
    curiosity: number;
}
export interface PersonaState {
    version: number;
    packageVersion: string;
    at: string;
    reason: string;
    note?: string;
    core: PersonaCore;
    peripheral: PersonaPeripheral;
    profile: PersonaProfile;
}
export interface StateIndexEntry {
    stateVersion: number;
    packageVersion: string;
    at: string;
    reason: string;
    note?: string;
}
export interface StateIndex {
    current: number;
    entries: StateIndexEntry[];
}
export declare const DEFAULT_CORE: PersonaCore;
export declare const DEFAULT_PERIPHERAL: PersonaPeripheral;
export declare const MAX_DELTA_PER_WEEK = 0.05;
export interface PersonaStateStore {
    readIndex(): StateIndex | undefined;
    readCurrent(): PersonaState | undefined;
    ensureInitial(packageVersion: string, reason: string): PersonaState;
    writeState(patch: {
        peripheral: PersonaPeripheral;
        reason: string;
        note?: string;
    }, packageVersion: string): PersonaState;
    writeProfile(patch: {
        profile: PersonaProfile;
        reason: string;
        note?: string;
    }, packageVersion: string): PersonaState;
    rollbackTo(version: number): PersonaState | undefined;
    listVersions(): number[];
}
export interface PersonaStateOptions {
    now?: () => Date;
}
export declare function createPersonaStateStore(handle: DbHandle | undefined, options?: PersonaStateOptions): PersonaStateStore;
export declare function coreFromCode(): PersonaCore;
