import type { DbHandle } from './db/connect.js';
import type { PeopleCard } from './people.js';
export type SourceKind = 'impression' | 'term';
export interface SourceTarget {
    kind: SourceKind;
    id: string;
}
export interface PeopleStore {
    load(who: string): PeopleCard | undefined;
    loadAll(): PeopleCard[];
    save(card: PeopleCard): void;
    remove(who: string): boolean;
    targetsOf(eventId: string): SourceTarget[];
    sourcesOf(kind: SourceKind, id: string): string[];
    count(): number;
    verify(): string[];
}
export interface PeopleStoreOptions {
    now?: () => Date;
}
export declare function createPeopleStore(handle: DbHandle | undefined, options?: PeopleStoreOptions): PeopleStore;
