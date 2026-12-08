import type { PersonaModuleDeps } from '../modules/persona/runtime.js';
import type { FactView } from '../memory/fact_view.js';
import type { SubjectiveLog } from '../memory/subjective.js';
import type { TicRuntime } from '../memory/tic.js';
import type { WiringContext } from './context.js';
export interface PersonaWiring {
    version: string;
    traceStateWrite: (version: number) => void;
    subjective: SubjectiveLog;
    facts: FactView;
    ticStore: () => TicRuntime | undefined;
    briefOf: (scope: string, inner?: boolean) => string;
}
export declare function wirePersona(ctx: WiringContext, extra: PersonaWiring): PersonaModuleDeps;
