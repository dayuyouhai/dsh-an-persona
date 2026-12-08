import type { ModelSettingsStore } from '../../config/model_settings.js';
import type { DbHandle } from '../../memory/db/connect.js';
import type { FactAuditPort } from './fact_audit_compat.js';
import { type FactGuardPort } from './fact_guard.js';
export interface FactAuditSetupDeps {
    db?: DbHandle;
    settings: ModelSettingsStore;
    note: (...messages: string[]) => void;
    personOf?: (scope: string) => string;
    enabled?: () => boolean;
}
export interface FactAuditSetup {
    audit: FactAuditPort;
    guard: FactGuardPort;
}
export declare function setupFactAudit(deps: FactAuditSetupDeps): FactAuditSetup;
