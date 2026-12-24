import { openDb } from './connect.js';
import { openIndexDb } from './index_db.js';
import { ensureMemoryLayers } from './memory_backfill.js';
import { createRecordsDb } from './store.js';
import { createPersonAccountStore } from '../person_account.js';
export function installPersonaDb(ctx, dataDir, note) {
    const opened = openDb(dataDir);
    if (opened.error !== undefined)
        note(`db:open:${opened.error}`);
    if (opened.migrated !== undefined) {
        note(`db:migrated:${opened.migrated.from}->${opened.migrated.to}:backup=${opened.migrated.backup}`);
    }
    const handle = opened.handle;
    if (handle === undefined)
        return undefined;
    const accounts = createPersonAccountStore(handle);
    const openedIndex = openIndexDb(dataDir);
    if (openedIndex.error !== undefined)
        note(`index-db:open:${openedIndex.error}`);
    const indexHandle = openedIndex.handle;
    if (indexHandle !== undefined)
        handle.follow(indexHandle);
    if (indexHandle !== undefined) {
        try {
            ensureMemoryLayers(handle.db, indexHandle.db);
        }
        catch (error) {
            note(`memory-layers:${error instanceof Error ? error.message : String(error)}`);
        }
    }
    const records = createRecordsDb(handle, {
        personOf: accounts.personOf,
        deferDrain: true,
        ...(indexHandle === undefined ? {} : { layers: indexHandle }),
    });
    ctx.effect?.(() => () => {
        records.close();
    }, 'persona.db');
    return { records, handle, ...(indexHandle === undefined ? {} : { indexHandle }), accounts };
}
