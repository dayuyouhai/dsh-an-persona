import type { FactGuardReviewPort } from '../controller/consolidation_facts.js';
import type { ObservationRuntime } from '../controller/drift_apply.js';
import type { LearnTrace } from '../controller/learn_distill.js';
import type { LifeCaseStore } from '../memory/life_case_store.js';
import type { MindService } from '../controller/mind_service.js';
import type { WeatherService } from '../controller/weather_service.js';
import type { GrowthRuntime } from '../memory/growth.js';
import type { PeopleRuntime } from '../memory/people_runtime.js';
import type { PersonaRuntime } from '../memory/persona_runtime.js';
import type { SubjectiveLog } from '../memory/subjective.js';
import type { TicRuntime } from '../memory/tic.js';
import type { FactView } from '../memory/fact_view.js';
import type { InferPort } from '../llm/gateway.js';
import type { ModuleHost } from '../kernel/runtime.js';
import type { AuditModule } from '../modules/audit/runtime.js';
import type { DiaryModule } from '../modules/diary/runtime.js';
import type { KnowledgeModule } from '../modules/knowledge/runtime.js';
import type { MemoryRuntime, MemoryRuntimeDeps } from '../modules/memory/runtime.js';
import type { PersonaModule } from '../modules/persona/runtime.js';
import type { OpsModule, OpsModuleDeps } from '../modules/ops/runtime.js';
import type { ToolsModule } from '../modules/tools/runtime.js';
import type { WiringContext } from './context.js';
export interface EarlyModuleDeps {
    version: string;
    traceStateWrite: (version: number) => void;
    subjective: SubjectiveLog;
    facts: FactView;
    ticStore: () => TicRuntime | undefined;
    briefOf: () => (scope: string, inner?: boolean) => string;
}
export interface EarlyModules {
    tools: ToolsModule;
    persona: PersonaModule;
    audit: AuditModule;
}
export declare function setupEarlyModules(host: ModuleHost, wiring: WiringContext, deps: EarlyModuleDeps): EarlyModules;
export interface MidModuleDeps {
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
    onBatchApplied: NonNullable<MemoryRuntimeDeps['onBatchApplied']>;
    learnNote: (text: string) => void;
    traceLearn: (trace: LearnTrace) => void;
    syncVectors: () => void | Promise<void>;
    lifeState?: () => string[];
    mind?: MindService;
}
export interface MidModules {
    memory: MemoryRuntime;
    knowledge: KnowledgeModule;
}
export declare function setupMidModules(host: ModuleHost, wiring: WiringContext, deps: MidModuleDeps): MidModules;
export interface LateModuleDeps {
    persona: PersonaRuntime;
    people: PeopleRuntime;
    life: () => LifeCaseStore;
    mind: MindService;
    weather: WeatherService;
    beforeWrite: () => Promise<void>;
    observations?: () => Array<{
        text: string;
    }>;
    adopt?: (text: string) => {
        ok: boolean;
        error?: string;
    };
    searchDayDates?: (query: string) => Promise<string[]>;
}
export interface LateModules {
    diary: DiaryModule;
}
export declare function setupLateModules(host: ModuleHost, wiring: WiringContext, deps: LateModuleDeps): LateModules;
export interface ControlModuleDeps {
    ops: OpsModuleDeps;
}
export interface ControlModules {
    ops: OpsModule;
}
export declare function setupControlModules(host: ModuleHost, deps: ControlModuleDeps): ControlModules;
