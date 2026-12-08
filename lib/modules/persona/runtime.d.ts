import { type PersonaRuntime, type PersonaRuntimeDeps } from '../../memory/persona_runtime.js';
import { type PeopleRuntime, type PeopleRuntimeDeps } from '../../memory/people_runtime.js';
import { observationPanel, type ObservationRuntime } from '../../controller/drift_apply.js';
import type { GrowthRuntime } from '../../memory/growth.js';
import type { SettingsStore } from '../../core/settings.js';
import type { RecordsDb } from '../../memory/db/store.js';
import { type PersonaSourceDeps } from './source.js';
import type { PersonaSource } from '../../kernel/contracts/persona.js';
export interface PersonaModuleDeps {
    runtime: Omit<PersonaRuntimeDeps, 'growth' | 'observations'>;
    people: PeopleRuntimeDeps;
    drift: {
        settings: SettingsStore;
        db?: RecordsDb;
    };
    source: Pick<PersonaSourceDeps, 'learnedTics' | 'active' | 'extended' | 'briefOf'>;
}
export interface PersonaModule {
    source: PersonaSource;
    persona: PersonaRuntime;
    people: PeopleRuntime;
    drift: ObservationRuntime;
    growth: GrowthRuntime;
    observation: ReturnType<typeof observationPanel>;
}
export declare function setupPersonaModule(deps: PersonaModuleDeps): PersonaModule;
