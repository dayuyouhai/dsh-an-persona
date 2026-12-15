import type { ContextPlan } from './context_plan.js';
import { type LookupScopeName } from './lookup_hit.js';
import type { FileRowLike } from './lookup_kernel.js';
export declare const MAX_LOOKUP_QUERIES = 6;
export interface LookupQuerySpec {
    query: string;
    scope?: LookupScopeName;
}
export interface LookupPlanInput {
    queries: LookupQuerySpec[];
    since?: string;
    until?: string;
    order?: 'recent' | 'oldest';
    now: number;
    before?: string;
    text?: string;
    lookupMax: number;
    onFiles?: (rows: FileRowLike[]) => void;
}
export declare function planLookupQueries(input: LookupPlanInput): ContextPlan;
