import { historyRows } from './persona_history.js';
import type { PersonaCore, PersonaStateStore } from './persona_state.js';
import type { PersonaIdentity, PersonaProfile } from './presets.js';
import type { SaveProfileResult } from './profile_service.js';
import type { Disposition, DispositionReading } from './disposition.js';
import type { GrowthEntry, GrowthRuntime, GrowthSnapshotView } from './growth.js';
import type { ObservationView } from './drift.js';
import type { SubjectiveLog } from './subjective.js';
import type { DbHandle } from './db/connect.js';
export interface PersonaRuntimeDeps {
    db?: DbHandle;
    subjective: SubjectiveLog;
    growth: GrowthRuntime;
    observations?: () => ObservationView[];
    version: string;
    onWritten: (version: number) => void;
    note: (message: string) => void;
}
export interface PersonaSnapshot {
    version: number | null;
    peripheral: Record<string, number>;
    disposition: DispositionReading;
    history: ReturnType<typeof historyRows>;
    growth: GrowthEntry[];
    observations: ObservationView[];
    growthSnapshots: GrowthSnapshotView[];
}
export interface PersonaRuntime {
    state: PersonaStateStore;
    version(): number | null;
    core(): PersonaCore;
    profile(): PersonaProfile;
    identity(): PersonaIdentity;
    disposition(): DispositionReading;
    peripheral(): {
        initiative: number;
        warmth: number;
        curiosity: number;
    };
    applyDisposition(score: Disposition & {
        why: string;
    }, basedOn: string[]): void;
    applyOwn(input: {
        text: string;
        why: string;
    }, basedOn: string[]): boolean;
    settleOwn(reason: string): boolean;
    applyProfile(next: PersonaProfile, reason: string, note?: string): number;
    saveProfile(input: unknown): SaveProfileResult;
    setField(field: string, value: string): string;
    rollback(version: number | undefined): string;
    growthList(): GrowthEntry[];
    removeGrowth(text: string): {
        ok: true;
    } | {
        ok: false;
        error: string;
    };
    rollbackGrowth(version: number): {
        ok: true;
        version: number;
        entries: GrowthEntry[];
    } | {
        ok: false;
        error: string;
    };
    growthSnapshots(): GrowthSnapshotView[];
    view(): PersonaSnapshot;
}
export declare function createPersonaRuntime(deps: PersonaRuntimeDeps): PersonaRuntime;
