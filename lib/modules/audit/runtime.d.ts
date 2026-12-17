import { type FactAuditSetupDeps } from './fact_audit_wiring.js';
import type { FactLabelStore } from '../../memory/fact_labels.js';
import type { FactGuardPort } from './fact_guard.js';
export interface AuditModuleDeps extends FactAuditSetupDeps {
}
export interface AuditModule {
    factGuard?: FactGuardPort;
    factLabels?: FactLabelStore;
    dispose(): void;
}
export declare function setupAuditModule(deps: AuditModuleDeps): AuditModule;
