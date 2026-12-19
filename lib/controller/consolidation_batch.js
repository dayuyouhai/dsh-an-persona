import { DEFAULT_WHO } from '../memory/events.js';
import { consolidateRounds } from './consolidation_run.js';
import { retryableFailure, environmentFailure, environmentReason } from './consolidation_verdict.js';
import { clampIntervalMinutes, clampMaxTurns, createPlanner } from './consolidation_plan.js';
function turnsIn(batch) {
    return batch.filter((entry) => entry.role === 'user').length;
}
export function createConsolidationRunner(deps) {
    const now = deps.now ?? (() => Date.now());
    const lastRunAt = new Map();
    let running = false;
    const wmFor = (scope) => deps.watermarkOf?.(scope) ?? (scope === DEFAULT_WHO ? deps.watermark : undefined);
    const chatFor = (scope) => scope === DEFAULT_WHO ? deps.chat : deps.chatOf?.(scope);
    const auditedScopes = new Set();
    const bootAt = now();
    const { orderedScopes, planFor } = createPlanner({ deps, wmFor, chatFor, now, lastRunAt, auditedScopes, bootAt });
    return {
        lastAt: () => deps.watermark.lastAt(),
        pendingMarks: () => deps.marks?.pending(deps.watermark.lastAt()).length ?? 0,
        busy: () => running,
        async maybeRun(options = {}) {
            if (running)
                return { ran: false, ok: true };
            if (options.force !== true && !deps.enabled())
                return { ran: false, ok: true };
            if (!deps.canRun())
                return { ran: false, ok: true };
            if (!deps.infer.available('consolidate'))
                return { ran: false, ok: true };
            const maxTurns = clampMaxTurns(deps.maxTurns?.());
            const maxIntervalMs = clampIntervalMinutes(deps.maxIntervalMinutes?.()) * 60_000;
            for (const scope of orderedScopes(options)) {
                const plan = planFor(scope, maxTurns, maxIntervalMs, options);
                if (plan === undefined)
                    continue;
                const { wm, pending } = plan;
                const first = pending[0];
                const last = pending[pending.length - 1];
                if (first === undefined || last === undefined)
                    continue;
                if (plan.boundary === 'silent') {
                    wm.done({ from: first.at, to: last.at, events: 0 });
                    deps.trace({ input: `${scope} ${turnsIn(pending)} turns`, reason: `${scope} nothing:no-user-turn`, ok: true, ms: 0 });
                    return { ran: true, ok: true };
                }
                const state = wm.read();
                const failures = state.segments.filter((segment) => segment.status === 'failed' && segment.from === first.at);
                const lastFailedMs = failures.length === 0 ? undefined : Date.parse(failures[failures.length - 1]?.at ?? '');
                if (lastFailedMs !== undefined && Number.isFinite(lastFailedMs)) {
                    const waitMs = Math.min(6, 2 ** failures.length) * 60_000;
                    if (now() - lastFailedMs < waitMs)
                        continue;
                }
                const startedAt = Date.now();
                running = true;
                try {
                    const knownPending = () => deps.knownPendingOf?.(scope)
                        ?? (scope === DEFAULT_WHO ? deps.knownPending?.() : undefined)
                        ?? [];
                    const knownFacts = () => deps.knownFactsOf?.(scope) ?? [];
                    const knownJudgments = () => deps.knownJudgmentsOf?.(scope) ?? [];
                    const knownTerms = () => deps.knownTermsOf?.(scope)
                        ?? (scope === DEFAULT_WHO ? deps.knownTerms?.() : undefined)
                        ?? [];
                    const knownSelfTerms = () => deps.knownSelfTermsOf?.(scope) ?? [];
                    const knownSelfRefs = () => deps.knownSelfRefsOf?.(scope) ?? [];
                    const result = await consolidateRounds({
                        infer: deps.infer,
                        ...(deps.factGuard === undefined ? {} : { factGuard: deps.factGuard }),
                        turns: pending.map((entry) => ({ role: entry.role, text: entry.text, at: entry.at, ...(entry.id === undefined ? {} : { id: entry.id }) })),
                        who: scope,
                        scope,
                        counterpartPronoun: deps.counterpartPronounOf?.(scope) ?? 'Ta',
                        from: first.at,
                        to: last.at,
                        ...(deps.observations === undefined ? {} : { observations: deps.observations }),
                        ...(knownPending === undefined ? {} : { knownPending }),
                        ...(knownFacts === undefined ? {} : { knownFacts }),
                        ...(knownJudgments === undefined ? {} : { knownJudgments }),
                        ...(scope === DEFAULT_WHO && deps.knownGrowth !== undefined ? { knownGrowth: deps.knownGrowth } : {}),
                        ...(scope === DEFAULT_WHO && deps.growthLimit !== undefined ? { growthLimit: deps.growthLimit } : {}),
                        ...(knownTerms === undefined ? {} : { knownTerms }),
                        ...(knownSelfTerms === undefined ? {} : { knownSelfTerms }),
                        ...(knownSelfRefs === undefined ? {} : { knownSelfRefs }),
                        ...(scope === DEFAULT_WHO && deps.marks !== undefined
                            ? { marks: deps.marks.pending(wm.lastAt()).map((mark) => ({ at: mark.at, title: mark.title })) }
                            : {}),
                    });
                    const trace = (entry) => {
                        deps.trace({
                            input: `${scope} ${turnsIn(pending)} turns`,
                            ...(result.prompt === undefined ? {} : { system: result.prompt.system, sent: result.prompt.sent }),
                            ...entry,
                        });
                    };
                    const ENV_FOLD = 6;
                    const settleFailure = (reason, failure) => {
                        const policy = deps.retryPolicy?.() ?? { retry: true, maxRetries: 3 };
                        const budget = Math.max(0, Math.round(policy.maxRetries));
                        const isEnviron = environmentFailure(failure) || environmentReason(reason);
                        const contentFailures = failures.filter((segment) => !environmentReason(segment.reason ?? '')).length;
                        const environmentFailures = failures.filter((segment) => environmentReason(segment.reason ?? '')).length;
                        const envCount = environmentFailures + (isEnviron ? 1 : 0);
                        const used = contentFailures + (isEnviron ? 0 : 1) + Math.floor(envCount / ENV_FOLD);
                        const giveUp = retryableFailure(failure) && !isEnviron && (policy.retry === false || used > budget);
                        if (giveUp) {
                            wm.skip({ from: first.at, to: last.at, reason });
                            deps.onSkipped?.({ from: first.at, to: last.at, reason, attempts: used, scope });
                            trace({ reason: `${scope} gave-up:${reason}`, ok: false, ms: Date.now() - startedAt });
                            return { ran: true, ok: false, gaveUp: true, reason };
                        }
                        wm.failed({ from: first.at, to: last.at, reason });
                        deps.onFailed({ from: first.at, to: last.at, reason, turns: turnsIn(pending), scope });
                        trace({ reason: `${scope} skipped:${reason}`, ok: false, ms: Date.now() - startedAt });
                        return { ran: true, ok: false, retrying: true, reason };
                    };
                    if (result.failure === undefined) {
                        const readTo = last.at;
                        const batch = { from: first.at, to: readTo, turns: turnsIn(pending), scope, boundary: plan.boundary };
                        const commit = () => {
                            deps.onApplied(result, batch);
                            wm.done({ from: first.at, to: readTo, events: 0 });
                        };
                        try {
                            if (deps.transact === undefined)
                                commit();
                            else
                                deps.transact(commit);
                        }
                        catch (error) {
                            const message = error instanceof Error ? error.message : String(error);
                            return settleFailure(`apply:${message}`, 'store');
                        }
                        if (plan.boundary !== 'repair' && (!plan.startup || plan.boundary !== 'gap'))
                            lastRunAt.set(scope, now());
                        if (deps.reconcile !== undefined) {
                            try {
                                await deps.reconcile(scope, { added: result.impressions?.length ?? 0 });
                            }
                            catch (error) {
                                deps.note?.(`reconcile:${scope}:${error instanceof Error ? error.message : String(error)}`);
                            }
                        }
                        trace({
                            reason: `${scope} slow${result.terms.length === 0 ? '' : ` terms:${result.terms.join('/')}`}`,
                            ok: true,
                            ms: Date.now() - startedAt,
                        });
                        return { ran: true, ok: true };
                    }
                    return settleFailure(result.reason ?? '?', result.failure);
                }
                catch (error) {
                    const reason = `apply:${error instanceof Error ? error.message : String(error)}`;
                    wm.failed({ from: first.at, to: last.at, reason });
                    deps.onFailed({ from: first.at, to: last.at, reason, turns: turnsIn(pending), scope });
                    deps.trace({
                        input: `${scope} ${turnsIn(pending)} turns`,
                        reason: `${scope} skipped:${reason}`,
                        ok: false,
                        ms: Date.now() - startedAt,
                    });
                    return { ran: true, ok: false, retrying: true, reason };
                }
                finally {
                    running = false;
                }
            }
            return { ran: false, ok: true };
        },
    };
}
