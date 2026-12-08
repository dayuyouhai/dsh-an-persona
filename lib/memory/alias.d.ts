import type { RecordsDb } from './db/store.js';
import type { PersonAccountStore } from './person_account.js';
export interface PersonAlias {
    who: string;
    canonical: string;
    at: string;
    why: string;
}
export interface AliasStore {
    all(): PersonAlias[];
    resolve(who: string): string;
    aliasesOf(canonical: string): PersonAlias[];
    link(input: {
        who: string;
        canonical: string;
        why: string;
    }): PersonAlias[];
    unlink(who: string): PersonAlias[];
    claim(input: {
        claim: string;
        evidence: string;
        confidence: number;
    }, minConfidence: number, canonical: string): PersonAlias | undefined;
}
export declare function createAliasStore(db: RecordsDb | undefined, identity?: PersonAccountStore): AliasStore;
