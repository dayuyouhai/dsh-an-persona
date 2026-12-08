import { OWNER_SCOPE } from '../core/scope.js';
import { activeImpressions } from './people_belief.js';
import { mergeJudgmentGroup } from './people_merge.js';
export function createJudgmentApi(deps) {
    return {
        judgmentRefs: (scope = OWNER_SCOPE) => {
            const card = deps.cardFor(scope);
            if (card === undefined)
                return [];
            const list = activeImpressions(card.impressions)
                .filter((item) => item.closed !== true && item.supersededBy === undefined && item.kind !== 'fact' && item.kind !== 'pending')
                .sort((left, right) => right.weight - left.weight || right.lastAt.localeCompare(left.lastAt));
            return list.slice(0, 40).map((item) => ({ id: item.id, text: item.text, kind: item.kind }));
        },
        judgmentItems: (scope = OWNER_SCOPE) => {
            const card = deps.cardFor(scope);
            if (card === undefined)
                return [];
            return activeImpressions(card.impressions)
                .filter((item) => item.closed !== true && item.supersededBy === undefined && item.forgottenAt === undefined)
                .filter((item) => item.kind !== 'fact' && item.kind !== 'pending')
                .sort((left, right) => right.weight - left.weight || right.lastAt.localeCompare(left.lastAt))
                .map((item) => ({
                id: item.id,
                kind: item.kind,
                text: item.text,
                hits: item.hits,
                firstAt: item.firstAt,
                lastAt: item.lastAt,
                weight: item.weight,
            }));
        },
        mergeJudgments: (scope, keepId, mergeIds) => {
            let merged = 0;
            deps.applyToCard((card) => {
                const result = mergeJudgmentGroup(card.impressions, keepId, mergeIds);
                merged = result.merged ?? 0;
                return result.list;
            });
            return merged;
        },
    };
}
