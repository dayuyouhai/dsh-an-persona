import type { DatabaseSync } from 'node:sqlite';
import type { FactQuote } from './people_belief.js';
export interface FactViewEntry {
    id: string;
    personId: string;
    text: string;
    slot: string;
    value: string;
    polarity: string;
    singleValue: boolean;
    statementId: string;
    source: string;
    revisionOf: string;
    validFrom: string;
    validTo: string;
    updatedAt: string;
    quotes: FactQuote[];
    legacyQuotes?: string[];
}
export interface FactView {
    active(personId: string): FactViewEntry[];
    history(personId: string): FactViewEntry[];
    get(id: string): FactViewEntry | undefined;
    isFactId(id: string): boolean;
    impressionIdOf(id: string): string;
    hasActiveFor(personId: string): boolean;
    count(personId?: string): number;
    verify(): string[];
}
export declare function createFactView(db: DatabaseSync | undefined): FactView;
