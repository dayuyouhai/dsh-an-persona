import type { PersonaConfig } from '../config/schema.js';
import type { Clock } from '../core/clock.js';
import type { DebugLog } from '../memory/debug_log.js';
import type { InferPort } from '../llm/gateway.js';
import type { ModelControl } from '../llm/model_control.js';
import type { ModuleRegistry } from '../kernel/contracts/module.js';
import type { PersonAccountStore } from '../memory/person_account.js';
import type { SettingsBundle } from '../ui/host/settings_bundle.js';
import type { Storage } from '../ui/host/storage.js';
export interface WiringContext {
    config: PersonaConfig;
    clock: Clock;
    storage: Storage;
    settings: SettingsBundle;
    modelControl: ModelControl;
    identity: PersonAccountStore;
    modules: ModuleRegistry;
    debugLog: DebugLog;
    note: (...messages: string[]) => void;
    infer: () => InferPort;
    web: () => unknown;
}
export declare function requireWiringInfer(port: InferPort | undefined): InferPort;
