import type { LookupKind } from './lookup_hit.js';
export type RecallIntent = 'fact' | 'time_record' | 'quote' | 'artifact' | 'general';
export interface QueryPlan {
    text: string;
    exactTerms: string[];
    terms: string[];
    ftsTerms: string[];
    entities: string[];
    order?: 'oldest' | 'recent';
    memoryTypes: LookupKind[];
    intent: RecallIntent;
}
export declare function planQuery(text: string): QueryPlan;
export declare function planNeedles(plan: QueryPlan): string[];
export declare function planFtsNeedles(plan: QueryPlan): string[];
