import type { PeopleCard } from './people.js';
export declare function currentTermsOf(card: PeopleCard, preferred?: string): {
    current?: string;
    selfCurrent?: string;
};
export interface PersonLines {
    identity: string[];
    volatile: string[];
}
export interface PersonPresentOptions {
    speaking?: boolean;
    current?: string;
    selfCurrent?: string;
    displayName?: string;
    focus?: string;
}
export declare function describePersonParts(card: PeopleCard, options?: PersonPresentOptions): PersonLines;
export declare function describePerson(card: PeopleCard, options?: PersonPresentOptions): string[];
