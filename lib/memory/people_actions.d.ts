import type { PeopleStore } from './people_store.js';
export declare const MAX_IMPRESSION_TEXT = 160;
export declare function retireImpression(people: PeopleStore | undefined, who: string, id: string): boolean;
export declare function reviseImpression(people: PeopleStore | undefined, who: string, id: string, text: string, now?: string): boolean;
