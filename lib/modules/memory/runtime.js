import { createConsolidationWiring } from '../../controller/consolidation_wiring.js';
export { retryPolicyOf, retrySkippedAction } from '../../controller/consolidation_wiring.js';
import { createTicLearning } from '../../controller/tic_learn.js';
import { createTicRuntime } from '../../memory/tic.js';
import { quirkExamplesOf } from '../../memory/persona_compile.js';
import { createRoutedSearchPort } from '../../controller/learn_search.js';
export function setupMemoryRuntime(deps) {
    const consolidation = createConsolidationWiring({
        ledger: deps.ledger,
        ...(deps.transact === undefined ? {} : { transact: deps.transact }),
        chat: deps.chat,
        ...(deps.chatOf === undefined ? {} : { chatOf: deps.chatOf }),
        ...(deps.scopes === undefined ? {} : { scopes: deps.scopes }),
        events: deps.events,
        people: deps.people,
        disposition: deps.persona.disposition,
        applyDisposition: deps.persona.applyDisposition,
        applyOwn: deps.persona.applyOwn,
        settleOwn: deps.persona.settleOwn,
        applyObserve: deps.applyObserve,
        observations: deps.observations,
        ...(deps.applyAdopt === undefined ? {} : { applyAdopt: deps.applyAdopt }),
        dropGrowth: (text) => deps.persona.removeGrowth(text).ok === true,
        growth: deps.growth,
        ...(deps.growthLimit === undefined ? {} : { growthLimit: deps.growthLimit }),
        setTermPref: deps.setTermPref,
        ...(deps.sessionSummary === undefined ? {} : { sessionSummary: deps.sessionSummary }),
        ...(deps.summaryTurns === undefined ? {} : { summaryTurns: deps.summaryTurns }),
        ...(deps.onBatchApplied === undefined ? {} : { onBatchApplied: deps.onBatchApplied }),
        infer: deps.infer,
        canRun: () => deps.model.canRunBrain?.() ?? deps.model.canRun(),
        enabled: deps.enabled,
        ...(deps.factGuard === undefined ? {} : { factGuard: deps.factGuard, factClaims: deps.factGuard.claimStore }),
        ...(deps.retryPolicy === undefined ? {} : { retryPolicy: deps.retryPolicy }),
        note: deps.note,
        trace: (entry) => {
            deps.debugLog.write({ at: new Date().toISOString(), kind: 'consolidate', ...entry });
        },
    });
    const searchPort = deps.search ?? createRoutedSearchPort({ infer: deps.infer });
    const onTrace = (trace) => {
        deps.debugLog.write({
            at: new Date().toISOString(),
            kind: 'learn',
            trigger: 'learn',
            input: trace.material,
            system: trace.system,
            sent: trace.user,
            ...(trace.model === undefined ? {} : { model: trace.model }),
            ...(trace.raw === '' ? {} : { raw: trace.raw }),
            ...(trace.reasoning === '' ? {} : { reasoning: trace.reasoning, reasoningChars: trace.reasoning.length }),
            ms: trace.ms,
        });
    };
    const ticStore = deps.tic === undefined ? undefined : createTicRuntime(deps.tic.db);
    const ticLearning = ticStore === undefined
        ? undefined
        : createTicLearning({
            tic: ticStore,
            enabled: deps.tic.enabled,
            infer: deps.infer,
            files: deps.files,
            ...(searchPort === undefined ? {} : { search: searchPort }),
            ...(deps.ledger === undefined ? {} : { ledger: deps.ledger }),
            knowledge: deps.knowledge,
            existing: () => quirkExamplesOf(deps.persona.profile()),
            note: deps.onLearnNote,
            trace: onTrace,
        });
    return {
        consolidation,
        ...(ticLearning === undefined ? {} : { tic: ticLearning }),
        ...(ticStore === undefined ? {} : { ticStore }),
    };
}
