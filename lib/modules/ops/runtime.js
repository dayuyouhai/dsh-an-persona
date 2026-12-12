import { createBackupFacade } from './backup/service.js';
import { disabledBackupFacade } from './backup/disabled.js';
import { autoBackupDue, nextAutoBackupAt } from './backup/auto.js';
export function setupOpsModule(deps) {
    const backup = deps.enabled
        ? createBackupFacade({
            dataDir: deps.dataDir,
            store: deps.backupSettings,
            auto: { nextAt: () => nextAutoBackupAt(deps.backupSettings) },
            ...(deps.db === undefined ? {} : { db: deps.db }),
        })
        : disabledBackupFacade();
    return {
        backup,
        maintenance: deps.maintenance,
        port: {
            maintenance: deps.maintenance,
            ...(deps.vectors === undefined ? {} : { vectors: deps.vectors }),
            backup: {
                dueAt: () => nextAutoBackupAt(deps.backupSettings),
                run: () => {
                    if (!autoBackupDue(deps.backupSettings))
                        return;
                    const summary = backup.create('auto');
                    if (summary !== undefined)
                        deps.backupSettings.markAuto(summary.at);
                },
            },
        },
    };
}
