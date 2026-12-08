import type { PeopleCard } from './people.js';
export interface PersonLines {
    identity: string[];
    volatile: string[];
}
export interface PersonPresentOptions {
    speaking?: boolean;
    preferred?: string;
    displayName?: string;
    focus?: string;
}
export declare function describePersonParts(card: PeopleCard, options?: PersonPresentOptions): PersonLines;
export declare function describePerson(card: PeopleCard, options?: PersonPresentOptions): string[];
