import type { PersonaConfig } from './config/schema.js';
import type { PluginContext } from './core/types.js';
import type { Tracer } from './tracing/tracer.js';
import type { createConsolidationWiring } from './controller/consolidation_wiring.js';
import type { createDriftRuntime } from './controller/drift_apply.js';
import type { createPipeline } from './controller/pipeline.js';
import type { setupSearch } from './controller/vector_wiring.js';
import type { createObjectiveLog } from './memory/objective.js';
import type { createPersonaRuntime } from './memory/persona_runtime.js';
import type { createSubjectiveLog } from './memory/subjective.js';
import type { CommandRegistrationState } from './commands/register.js';
export interface CommandRuntimeDeps {
    ctx: PluginContext;
    version: string;
    note: (message: string) => void;
    config: PersonaConfig;
    pipeline: ReturnType<typeof createPipeline>;
    consolidation: ReturnType<typeof createConsolidationWiring>;
    lookup: ReturnType<typeof setupSearch>['lookup'];
    persona: ReturnType<typeof createPersonaRuntime>;
    objective: ReturnType<typeof createObjectiveLog>;
    subjective: ReturnType<typeof createSubjectiveLog>;
    tracer: Tracer;
    drift: ReturnType<typeof createDriftRuntime>['drift'];
}
export declare function registerCommands(deps: CommandRuntimeDeps): CommandRegistrationState;
