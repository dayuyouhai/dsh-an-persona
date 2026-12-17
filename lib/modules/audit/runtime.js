import { setupFactAudit } from './fact_audit_wiring.js';
export function setupAuditModule(deps) {
    if (deps.enabled?.() === false)
        return { dispose: () => { } };
    const setup = setupFactAudit(deps);
    return {
        factGuard: setup.guard,
        ...(setup.factLabels === undefined ? {} : { factLabels: setup.factLabels }),
        dispose: () => { void setup.guard.dispose(); },
    };
}
