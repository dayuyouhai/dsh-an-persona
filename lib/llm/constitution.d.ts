import { type PersonaProfile } from '../memory/presets.js';
import { type ContextKind } from '../memory/persona_context.js';
import type { PersonaCore } from '../memory/persona_state.js';
import type { TicEntry } from '../core/tic.js';
export interface ConstitutionDeps {
    core: () => PersonaCore;
    profile: () => PersonaProfile;
    growth: () => string;
    learnedTics?: () => TicEntry[];
    personLines: () => string[];
    contextKind?: () => ContextKind;
    contextLines?: () => string[];
    active: () => boolean;
}
export declare function createConstitution(deps: ConstitutionDeps): () => string;
