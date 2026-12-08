import { setupFactAudit, } from './fact_audit_wiring.js';
export function setupAuditModule(deps) {
    if (deps.enabled?.() === false)
        return { dispose: () => { } };
    const setup = setupFactAudit(deps);
    return {
        factAudit: setup.audit,
        factGuard: setup.guard,
        dispose: () => { void setup.guard.dispose(); },
    };
}
