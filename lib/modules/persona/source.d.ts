import type { PersonaCore } from '../../memory/persona_state.js';
import type { PersonaProfile } from '../../memory/presets.js';
import type { TicEntry } from '../../core/tic.js';
export interface PersonaSourceDeps {
    core: () => PersonaCore;
    profile: () => PersonaProfile;
    growth: () => string;
    learnedTics?: () => TicEntry[];
    personLines: (scope: string) => string[];
    active: () => boolean;
    extended?: () => boolean;
    briefOf: (scope: string, inner?: boolean) => string;
}
import type { PersonaSource } from '../../kernel/contracts/persona.js';
export declare function createPersonaSource(deps: PersonaSourceDeps): PersonaSource;
