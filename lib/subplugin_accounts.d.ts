import type { ObservedAccount } from './core/subplugin.js';
import type { RecordsDb } from './memory/db/store.js';
import type { PersonAccountStore } from './memory/person_account.js';
export interface AccountRegistryOptions {
    now?: () => Date;
    identity?: PersonAccountStore;
}
export declare function createAccountRegistry(db: RecordsDb | undefined, options?: AccountRegistryOptions): {
    observe(input: {
        pluginId: string;
        who: string;
        label?: string;
    }): void;
    list(): ObservedAccount[];
    claimOwner(input: {
        who: string;
        why: string;
    }): boolean;
    isOwnerLinked(who: string): boolean;
};
