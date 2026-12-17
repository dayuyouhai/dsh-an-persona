import { createFactNliJudge } from '../../memory/fact_nli.js';
import { createFactLabelStore } from '../../memory/fact_labels.js';
import { createFactGuard } from './fact_guard.js';
export function setupFactAudit(deps) {
    const guard = createFactGuard({
        ...(deps.db === undefined ? {} : { db: deps.db.db }),
        judge: createFactNliJudge(),
        settings: deps.settings,
        note: deps.note,
        ...(deps.personOf === undefined ? {} : { personOf: deps.personOf }),
        ...(deps.enabled === undefined ? {} : { enabled: deps.enabled }),
    });
    return {
        guard,
        ...(deps.db === undefined ? {} : { factLabels: createFactLabelStore(deps.db) }),
    };
}
