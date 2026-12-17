import type { ModelSettingsStore } from '../../config/model_settings.js';
import type { DbHandle } from '../../memory/db/connect.js';
import { type FactLabelStore } from '../../memory/fact_labels.js';
import { type FactGuardPort } from './fact_guard.js';
export interface FactAuditSetupDeps {
    db?: DbHandle;
    settings: ModelSettingsStore;
    note: (...messages: string[]) => void;
    personOf?: (scope: string) => string;
    enabled?: () => boolean;
}
export interface FactAuditSetup {
    guard: FactGuardPort;
    factLabels?: FactLabelStore;
}
export declare function setupFactAudit(deps: FactAuditSetupDeps): FactAuditSetup;
