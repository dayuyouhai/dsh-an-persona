import { type FactAuditSetupDeps } from './fact_audit_wiring.js';
import type { FactAuditPort } from './fact_audit_compat.js';
import type { FactGuardPort } from './fact_guard.js';
export interface AuditModuleDeps extends FactAuditSetupDeps {
}
export interface AuditModule {
    factAudit?: FactAuditPort;
    factGuard?: FactGuardPort;
    dispose(): void;
}
export declare function setupAuditModule(deps: AuditModuleDeps): AuditModule;
