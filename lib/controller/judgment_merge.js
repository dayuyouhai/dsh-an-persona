import { DEFAULT_WHO } from '../memory/events.js';
import { reconcileJudgments } from './consolidation_reconcile.js';
const COOLDOWN_MS = 6 * 60 * 60_000;
export function createJudgmentMerger(deps) {
    const now = deps.now ?? (() => Date.now());
    const cooldown = () => deps.cooldownMs ?? COOLDOWN_MS;
    let lastAt = 0;
    const run = async () => {
        const items = deps.people.judgmentItems(DEFAULT_WHO);
        if (items.length < 2)
            return { merged: 0, groups: 0, reason: 'judgments<2' };
        if (!deps.infer.available('reconcile'))
            return { merged: 0, groups: 0, reason: 'no-llm' };
        const outcome = await reconcileJudgments({ infer: deps.infer, items });
        let merged = 0;
        for (const plan of outcome.plans)
            merged += deps.people.mergeJudgments(DEFAULT_WHO, plan.keepId, plan.mergeIds);
        if (merged > 0)
            deps.note(`merge:judgments:${merged}`);
        return { merged, groups: outcome.plans.length, ...(outcome.reason === undefined ? {} : { reason: outcome.reason }) };
    };
    return {
        afterBatch: async (scope, info) => {
            if (scope !== DEFAULT_WHO)
                return;
            if (deps.people.judgmentItems(scope).length < 2)
                return;
            if (info.added <= 0 && now() - lastAt < cooldown())
                return;
            const result = await run();
            lastAt = now();
            if (result.groups === 0 && result.reason !== undefined)
                deps.note(`merge:none:${result.reason}`);
        },
        now: run,
    };
}
