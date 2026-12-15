import { type LookupQuerySpec } from '../memory/lookup_plan.js';
export interface LookupIntent {
    queries?: LookupQuerySpec[];
    ids?: string[];
    since?: string;
    until?: string;
    order?: 'recent' | 'oldest';
}
export declare function parseLookupIntent(root: Record<string, unknown>, maxQueryChars: number): LookupIntent;
