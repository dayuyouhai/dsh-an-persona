import type { DbHandle } from './connect.js';
import type { RecordsDb } from './store.js';
import type { PersonAccountStore } from '../person_account.js';
export interface PersonaDb {
    records: RecordsDb;
    handle: DbHandle;
    indexHandle?: DbHandle;
    accounts: PersonAccountStore;
}
export interface EffectHost {
    effect?(callback: () => () => void, label?: string): unknown;
}
export declare function installPersonaDb(ctx: EffectHost, dataDir: string, note: (message: string) => void): PersonaDb | undefined;
