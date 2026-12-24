import { dataDirSelection } from './config/data_dir.js';
import { resolveDataDir } from './config/paths.js';
import { copyDataDir } from './modules/ops/backup/data_backup.js';
import { createDataDirSettings } from './ui/host/data_dir_settings.js';
export function createDataDirBundle(configured, note) {
    const selection = dataDirSelection(configured);
    if (selection.staleOverride !== undefined) {
        const stale = selection.staleOverride;
        note(`data-dir:stale:${stale.path}:${stale.reason}:recovered=${stale.recovered}`);
    }
    const resolved = resolveDataDir(selection.dir);
    if (resolved.fallbackFrom !== undefined) {
        note(`data-dir:fallback:${resolved.fallbackFrom}:${resolved.fallbackError ?? ''}`);
    }
    return {
        active: resolved.dir,
        settings: createDataDirSettings({
            active: resolved.dir,
            configured,
            ...(resolved.fallbackFrom === undefined ? {} : { fallbackFrom: resolved.fallbackFrom }),
            relocate: (target, options) => copyDataDir(resolved.dir, target, options),
        }),
    };
}
