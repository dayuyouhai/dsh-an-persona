import type { EventBus } from './core/event_bus.js';
import type { PluginContext } from './core/types.js';
import type { PersonaConfig } from './config/schema.js';
import type { FsmState } from './behavior/fsm.js';
import type { Tracer } from './tracing/tracer.js';
import type { DoctorCheck } from './ui/host/api_contract.js';
import type { Ingress } from './controller/ingress.js';
import type { ActionRegistry } from './modules/tools/action_registry.js';
import type { SubpluginChatApi } from './core/subplugin.js';
export interface BootstrapDeps {
    ctx: PluginContext;
    tracer: Tracer;
    bus: EventBus;
    version: string;
    startedAt: string;
    config: PersonaConfig;
    dataDir: string;
    schemaLoaded: boolean;
    notes: string[];
    pipelineState: () => FsmState;
    doctor: () => DoctorCheck[];
    ingress: Ingress;
    chat?: SubpluginChatApi;
    actions?: ActionRegistry;
}
export declare function registerBootstrap(deps: BootstrapDeps): void;
