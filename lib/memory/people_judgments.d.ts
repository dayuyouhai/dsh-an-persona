import { type Impression } from './people_belief.js';
import type { PeopleCard } from './people.js';
export interface JudgmentItem {
    id: string;
    kind: string;
    text: string;
    hits: number;
    firstAt: string;
    lastAt: string;
    weight: number;
}
export interface JudgmentApi {
    judgmentRefs(scope?: string): Array<{
        id: string;
        text: string;
        kind: string;
    }>;
    judgmentItems(scope?: string): JudgmentItem[];
    mergeJudgments(scope: string, keepId: string, mergeIds: string[]): number;
}
export interface JudgmentApiDeps {
    cardFor(scope: string): PeopleCard | undefined;
    applyToCard(resolve: (card: PeopleCard) => Impression[]): number;
}
export declare function createJudgmentApi(deps: JudgmentApiDeps): JudgmentApi;
