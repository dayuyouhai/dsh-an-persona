import { openDb } from './connect.js';
import { createRecordsDb } from './store.js';
import { createPersonAccountStore } from '../person_account.js';
export function installPersonaDb(ctx, dataDir, note) {
    const opened = openDb(dataDir);
    if (opened.error !== undefined)
        note(`db:open:${opened.error}`);
    const handle = opened.handle;
    if (handle === undefined)
        return undefined;
    const accounts = createPersonAccountStore(handle);
    const records = createRecordsDb(handle, { personOf: accounts.personOf });
    ctx.effect?.(() => () => {
        records.close();
    }, 'persona.db');
    return { records, handle, accounts };
}
