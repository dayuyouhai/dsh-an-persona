import { createFactNliJudge } from '../../memory/fact_nli.js';
import { createFactGuard } from './fact_guard.js';
export function setupFactAudit(deps) {
    const judge = createFactNliJudge();
    const guard = createFactGuard({
        ...(deps.db === undefined ? {} : { db: deps.db.db }),
        judge,
        settings: deps.settings,
        note: deps.note,
        ...(deps.personOf === undefined ? {} : { personOf: deps.personOf }),
        ...(deps.enabled === undefined ? {} : { enabled: deps.enabled }),
    });
    const audit = {
        runNow: async () => {
            const result = await guard.runNow();
            return {
                ran: result.ran,
                ...(result.reason === undefined ? {} : { reason: result.reason === 'no-db' ? 'no-model' : result.reason }),
                checked: result.checked,
                supported: result.active,
                rejected: result.rejected,
                disputed: result.disputed,
            };
        },
        status: () => {
            const status = guard.status();
            return {
                mode: status.mode,
                target: status.target,
                model: status.model,
                pending: status.pending,
                active: status.active,
                rejected: status.rejected,
                disputed: status.disputed,
                superseded: status.superseded,
                lastAt: status.lastAt,
                running: status.running,
                recent: status.recent.map((row) => ({
                    who: row.who,
                    claim: row.claim,
                    quote: row.quote,
                    status: row.status,
                    evidence: row.evidence,
                    lastError: row.lastError,
                    updatedAt: row.updatedAt,
                })),
            };
        },
        reload: () => guard.reload(),
        dispose: () => guard.dispose(),
    };
    return { audit, guard };
}
