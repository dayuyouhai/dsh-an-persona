import type { DbHandle } from './db/connect.js';
export interface PersonAccount {
    sourceScope: string;
    personId: string;
    label: string;
    firstSeen: string;
    lastSeen: string;
    linkedBy: string;
}
export interface PersonAccountStore {
    resolve(sourceScope: string): string;
    labelOf(sourceScope: string): string | undefined;
    list(): PersonAccount[];
    observe(input: {
        sourceScope: string;
        label?: string;
    }): void;
    link(input: {
        sourceScope: string;
        canonical: string;
        linkedBy: string;
    }): void;
    unlink(sourceScope: string): void;
    unlinkPerson(personId: string): void;
    personOf: (sourceScope: string) => string;
}
export declare function createPersonAccountStore(handle: DbHandle | undefined): PersonAccountStore;
