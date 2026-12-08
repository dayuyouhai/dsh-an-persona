import type { PeopleCard } from './people.js';
import type { EventRecord } from './events.js';
import type { PersonAccount } from './person_account.js';
export type DeleteCardResult = {
    ok: true;
} | {
    ok: false;
    code: 'owner' | 'not-found';
};
export interface CardStorePort {
    load(who: string): PeopleCard | undefined;
    remove(who: string): boolean;
}
export declare function labelCard(card: PeopleCard, labelFor?: (source: string) => string | undefined): PeopleCard;
export declare function panelCards(cards: PeopleCard[], all: EventRecord[], accounts: PersonAccount[], personOf: (scope: string) => string, labelFor?: (source: string) => string | undefined): PeopleCard[];
export declare function dropCard(who: string, store: CardStorePort | undefined, unlinkPerson?: (personId: string) => void): DeleteCardResult;
