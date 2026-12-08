import { createDataBackup, defaultBackupDir, listDataBackups, pruneDataBackups, removeDataBackup, restoreDataBackup, verifyDataBackup, } from './data_backup.js';
export function createBackupFacade(options) {
    const backupDir = () => {
        const custom = options.store.current().dir.trim();
        return custom === '' ? defaultBackupDir(options.dataDir) : custom;
    };
    return {
        view() {
            const settings = options.store.current();
            const next = options.auto?.nextAt();
            return {
                settings,
                lastAutoAt: options.store.lastAutoAt(),
                backups: listDataBackups(backupDir()),
                nextAutoAt: settings.autoDays > 0 && next !== undefined
                    ? new Date(next).toISOString()
                    : '',
            };
        },
        save(patch) {
            return options.store.save(patch);
        },
        create(reason = 'manual') {
            const manifest = createDataBackup(options.dataDir, backupDir(), reason);
            prune(options.store.current().keep);
            return toSummary(manifest);
        },
        restore(id, scope) {
            options.db?.close();
            try {
                return restoreDataBackup(options.dataDir, backupDir(), id, scope);
            }
            finally {
                options.db?.reopen();
            }
        },
        verify(id) {
            return verifyDataBackup(backupDir(), id);
        },
        remove(id) {
            return removeDataBackup(backupDir(), id);
        },
    };
    function prune(keep) {
        pruneDataBackups(backupDir(), keep);
    }
}
function toSummary(manifest) {
    return {
        id: manifest.id,
        at: manifest.at,
        reason: manifest.reason,
        scope: 'all',
        fileCount: manifest.fileCount,
        totalBytes: manifest.totalBytes,
    };
}
