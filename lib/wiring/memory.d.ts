import type { FactGuardReviewPort } from '../controller/consolidation_facts.js';
import type { ObservationRuntime } from '../controller/drift_apply.js';
import type { LearnSearchPort } from '../controller/learn_search.js';
import type { GrowthRuntime } from '../memory/growth.js';
import type { PeopleRuntime } from '../memory/people_runtime.js';
import type { PersonaRuntime } from '../memory/persona_runtime.js';
import type { InferPort } from '../llm/gateway.js';
import type { SubjectiveLog } from '../memory/subjective.js';
import { type MemoryRuntimeDeps } from '../modules/memory/runtime.js';
import type { WiringContext } from './context.js';
export interface MemoryWiring {
    persona: PersonaRuntime;
    people: PeopleRuntime;
    growth: GrowthRuntime;
    drift: ObservationRuntime;
    factGuard?: FactGuardReviewPort;
    subjective?: SubjectiveLog;
    llm: {
        canRun: () => boolean;
        canRunBrain?: () => boolean;
        gateway: InferPort;
    };
    onBatchApplied?: NonNullable<MemoryRuntimeDeps['onBatchApplied']>;
    learnNote: (text: string) => void;
    search?: LearnSearchPort;
}
export declare function wireMemory(ctx: WiringContext, extra: MemoryWiring): MemoryRuntimeDeps;
