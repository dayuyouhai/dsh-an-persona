import { createConsolidationRunner } from './consolidation_batch.js';
import { personOfScope } from '../core/identity.js';
import { pronounOf } from '../core/gender.js';
import { createWatermark, watermarkKeyOf } from '../memory/watermark.js';
import { createMarkLog } from '../memory/marks.js';
import { DEFAULT_WHO } from '../memory/events.js';
import { applyFactClaims } from './consolidation_fact_claims.js';
import { applySelfFacts } from './consolidation_facts.js';
import { createPeopleUpkeep } from './people_upkeep.js';
import { createJudgmentMerger } from './judgment_merge.js';
export function createConsolidationWiring(deps) {
    const watermark = createWatermark(deps.ledger);
    const marks = createMarkLog(deps.ledger);
    const personWatermarks = new Map();
    const watermarkOf = (scope) => {
        if (scope === DEFAULT_WHO)
            return watermark;
        const cached = personWatermarks.get(scope);
        if (cached !== undefined)
            return cached;
        const created = createWatermark(deps.ledger, undefined, watermarkKeyOf(scope));
        personWatermarks.set(scope, created);
        return created;
    };
    const knownScopes = () => {
        const list = [DEFAULT_WHO, ...(deps.scopes?.() ?? [])]
            .map((scope) => scope.trim())
            .filter((scope, index, all) => scope !== '' && all.indexOf(scope) === index);
        return list;
    };
    const knownGrowth = deps.knownGrowth ??
        (deps.growth === undefined
            ? undefined
            : () => deps.growth.read().map((entry) => ({ id: entry.text, why: entry.why })));
    const termsFor = (scope) => {
        if (scope === DEFAULT_WHO && deps.knownTerms !== undefined)
            return deps.knownTerms();
        const card = deps.people.cardFor(scope);
        if (card === undefined)
            return [];
        return [...card.terms]
            .filter((item) => item.supersededBy === undefined)
            .sort((a, b) => b.hits - a.hits || b.lastAt.localeCompare(a.lastAt))
            .map((item) => ({ id: item.text, why: item.why }));
    };
    const selfTermsFor = (scope) => {
        if (scope === DEFAULT_WHO && deps.knownSelfTerms !== undefined)
            return deps.knownSelfTerms();
        const card = deps.people.cardFor(scope);
        if (card === undefined)
            return [];
        return [...card.selfTerms]
            .filter((item) => item.supersededBy === undefined)
            .sort((a, b) => b.hits - a.hits || b.lastAt.localeCompare(a.lastAt))
            .map((item) => ({ id: item.text, why: item.why }));
    };
    const selfRefsFor = (scope) => {
        if (scope === DEFAULT_WHO && deps.knownSelfRefs !== undefined)
            return deps.knownSelfRefs();
        const card = deps.people.cardFor(scope);
        if (card === undefined)
            return [];
        return [...(Array.isArray(card.selfRefs) ? card.selfRefs : [])]
            .filter((item) => item.supersededBy === undefined)
            .sort((a, b) => b.lastAt.localeCompare(a.lastAt) || b.hits - a.hits)
            .map((item) => ({ id: item.text, why: item.why }));
    };
    const merger = createJudgmentMerger({
        people: deps.people,
        infer: deps.infer,
        note: deps.note,
    });
    const runner = createConsolidationRunner({
        canRun: deps.canRun,
        enabled: deps.enabled,
        infer: deps.infer,
        ...(deps.factGuard === undefined ? {} : { factGuard: deps.factGuard }),
        chat: deps.chat,
        ...(deps.chatOf === undefined ? {} : { chatOf: deps.chatOf }),
        ...(deps.scopes === undefined ? {} : { scopes: deps.scopes }),
        watermark,
        watermarkOf,
        hasCard: (scope) => scope === DEFAULT_WHO || deps.people.cardFor(scope) !== undefined,
        counterpartPronounOf: (scope) => pronounOf((scope === DEFAULT_WHO ? deps.people.ownerCard() : deps.people.cardFor(scope))?.gender),
        events: deps.events,
        ...(deps.observations === undefined ? {} : { observations: deps.observations }),
        knownPendingOf: (scope) => scope === DEFAULT_WHO && deps.knownPending !== undefined
            ? deps.knownPending()
            : deps.people.openImpressionRefs(scope),
        knownFactsOf: (scope) => deps.people.openFactRefs(scope),
        knownJudgmentsOf: (scope) => deps.people.judgmentRefs(scope),
        ...(knownGrowth === undefined ? {} : { knownGrowth }),
        ...(deps.growthLimit === undefined ? {} : { growthLimit: deps.growthLimit }),
        knownTermsOf: termsFor,
        knownSelfTermsOf: selfTermsFor,
        knownSelfRefsOf: selfRefsFor,
        marks,
        onApplied: (result, batch) => {
            applyResult(deps, result, batch.scope);
            if (batch.scope === DEFAULT_WHO && deps.sessionSummary !== undefined) {
                try {
                    deps.sessionSummary.rebuild();
                }
                catch (error) {
                    deps.note(`summary:skipped:${error instanceof Error ? error.message : String(error)}`);
                }
            }
            if (deps.onBatchApplied !== undefined) {
                try {
                    deps.onBatchApplied(result, {
                        from: batch.from,
                        to: batch.to,
                        turns: batch.turns,
                        scope: batch.scope,
                        ...(batch.boundary === undefined ? {} : { boundary: batch.boundary }),
                    });
                }
                catch (error) {
                    deps.note(`batch:consumer:${error instanceof Error ? error.message : String(error)}`);
                }
            }
            deps.note(`consolidate${batch.scope === DEFAULT_WHO ? '' : `:${batch.scope}`}:slow from ${batch.turns} turns`);
        },
        onFailed: (info) => {
            deps.note(`consolidate${info.scope === DEFAULT_WHO ? '' : `:${info.scope}`}:skipped:${info.reason}`);
        },
        onSkipped: (info) => {
            deps.note(`consolidate${info.scope === DEFAULT_WHO ? '' : `:${info.scope}`}:gave-up:${info.reason}:tries=${info.attempts}`);
        },
        ...(deps.retryPolicy === undefined ? {} : { retryPolicy: deps.retryPolicy }),
        reconcile: (scope, info) => merger.afterBatch(scope, info),
        note: deps.note,
        trace: deps.trace,
        ...(deps.transact === undefined ? {} : { transact: deps.transact }),
    });
    const upkeep = createPeopleUpkeep({
        ledger: deps.ledger,
        people: deps.people,
        infer: deps.infer,
        canRun: deps.canRun,
        enabled: deps.enabled,
        note: deps.note,
    });
    const sweepOnce = async () => {
        await runner.maybeRun();
        if (!runner.busy())
            await upkeep.maybeRun();
    };
    return {
        watermark,
        lastAt: () => runner.lastAt(),
        pendingMarks: () => runner.pendingMarks(),
        problems: () => knownScopes().flatMap((scope) => watermarkOf(scope).problems()),
        busy: () => runner.busy(),
        mark: (title, basedOn) => marks.append({ title, basedOn }),
        maybeRun: (options) => runner.maybeRun(options),
        retry: () => {
            let count = 0;
            for (const scope of knownScopes())
                count += watermarkOf(scope).retrySkipped();
            if (count > 0)
                deps.note(`consolidate:retry-skipped:${count}`);
            return count;
        },
        stuckLines: () => knownScopes()
            .map((scope) => ({ scope, wm: watermarkOf(scope) }))
            .map((line) => ({ scope: line.scope, holes: line.wm.holes().length, skipped: line.wm.skipped().length }))
            .filter((line) => line.holes > 0 || line.skipped > 0),
        mergeJudgments: () => merger.now(),
        sweep: sweepOnce,
    };
}
export function retryPolicyOf(store) {
    return () => {
        const settings = store.current();
        return { retry: settings.retry, maxRetries: settings.maxRetries };
    };
}
export function retrySkippedAction(wiring) {
    return async () => {
        const retried = wiring.retry();
        const lines = wiring.stuckLines();
        const holes = lines.reduce((sum, line) => sum + line.holes, 0);
        const first = lines[0];
        const started = first !== undefined && !wiring.busy();
        if (first !== undefined && started) {
            void wiring.maybeRun({ scope: first.scope }).catch((error) => {
                console.error('consolidation-repair:', error);
            });
        }
        return { retried, holes, started };
    };
}
export function applyResult(deps, result, scope = DEFAULT_WHO) {
    const owner = scope === DEFAULT_WHO;
    const run = () => {
        const basedOn = [];
        if (owner && result.disposition !== undefined) {
            deps.applyDisposition(result.disposition, basedOn);
        }
        if (owner && result.own !== undefined && deps.applyOwn(result.own, basedOn)) {
            deps.note(`own:${result.own.text.slice(0, 12)}`);
        }
        if (owner && result.ownSettled === true && deps.settleOwn?.('consolidation') === true) {
            deps.note('own:settled');
        }
        if (owner && result.ungrow !== undefined) {
            for (const text of result.ungrow) {
                if (deps.dropGrowth?.(text) === true)
                    deps.note(`ungrow:${text.slice(0, 12)}`);
            }
        }
        if (owner && result.adopt !== undefined) {
            for (const text of result.adopt) {
                const adopted = deps.applyAdopt?.(text);
                if (adopted?.ok === true)
                    deps.note(`adopt:${text.slice(0, 12)}`);
                else if (adopted?.error === 'full')
                    deps.note('adopt:full');
            }
        }
        if (result.observe !== undefined) {
            const line = deps.applyObserve?.(result.observe, basedOn);
            if (line !== undefined)
                deps.note(line);
        }
        if (owner && result.prefer !== undefined) {
            deps.setTermPref?.(result.prefer);
            deps.noteTermHeard?.(result.prefer);
        }
        if (!owner && ((result.terms ?? []).length > 0 || (result.selfTerms ?? []).length > 0 || (result.selfRefs ?? []).length > 0 || (result.impressions?.length ?? 0) > 0 || (result.facts?.length ?? 0) > 0))
            deps.people.ensureCard?.(scope);
        const factCandidates = result.facts ?? [];
        const judgments = (result.impressions ?? []).filter((item) => item.kind !== 'fact');
        if ((result.impressions?.length ?? 0) > judgments.length) {
            deps.note('fact-bypass:impressions');
        }
        const impressions = judgments;
        deps.note(...deps.people.apply({
            who: scope,
            ...(result.relation === undefined ? {} : { relation: result.relation }),
            ...(impressions.length === 0 ? {} : { impressions }),
            ...(owner && result.todoDrafts !== undefined ? { todoDrafts: result.todoDrafts } : {}),
            ...(result.closes === undefined ? {} : { closes: result.closes }),
            ...(result.confirmed === undefined ? {} : { confirmed: result.confirmed }),
            ...(result.unterm === undefined ? {} : { dropTerms: result.unterm }),
            ...(result.selfUnterm === undefined ? {} : { dropSelfTerms: result.selfUnterm }),
            ...(result.selfRefUnterm === undefined ? {} : { dropSelfRefs: result.selfRefUnterm }),
            terms: result.terms,
            selfTerms: result.selfTerms,
            ...(result.selfRefs === undefined ? {} : { selfRefs: result.selfRefs }),
            basedOn,
        }));
        if (owner) {
            for (const term of result.terms)
                deps.noteTermHeard?.(term.text);
        }
        const personId = deps.people.cardFor?.(scope)?.who ?? personOfScope(scope);
        applyFactClaims(deps, factCandidates, [], scope, personId);
        if (deps.subjective !== undefined)
            applySelfFacts(deps.subjective, result.selfFacts ?? []);
    };
    if (deps.transact === undefined) {
        run();
        return;
    }
    deps.transact(run);
}
