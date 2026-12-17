import { OWNER_SCOPE } from '../core/scope.js';
import { retryPolicyOf } from '../modules/memory/runtime.js';
export function wireMemory(ctx, extra) {
    const { storage, settings: bundle, modules } = ctx;
    return {
        ...(extra.factGuard === undefined ? {} : { factGuard: extra.factGuard }),
        ...(extra.subjective === undefined ? {} : { subjective: extra.subjective }),
        ledger: storage.ledger,
        ...(storage.records === undefined ? {} : {
            transact: (work) => {
                storage.records?.transact(work);
            },
        }),
        chat: storage.chatLog,
        chatOf: storage.chatOf,
        scopes: () => storage.chatScopes(12),
        people: extra.people,
        events: extra.people.log,
        persona: extra.persona,
        growth: extra.growth,
        ...(modules.enabled('persona')
            ? { tic: { db: storage.records, enabled: () => bundle.ticSettings.current().enabled } }
            : {}),
        applyObserve: (input, basedOn) => extra.drift.observe(input, basedOn),
        observations: () => extra.drift.observing().map((item) => ({ text: item.text })),
        applyAdopt: (text) => extra.drift.keep(text, 'self'),
        growthLimit: () => bundle.driftSettings.current().maxGrowth,
        setTermPref: (text) => extra.people.setTermPref(text),
        noteTermHeard: (text) => extra.people.noteTermHeard(text),
        enabled: () => modules.enabled('memory'),
        retryPolicy: retryPolicyOf(bundle.wakeSettings),
        model: {
            canRun: extra.llm.canRun,
            ...(extra.llm.canRunBrain === undefined ? {} : { canRunBrain: extra.llm.canRunBrain }),
        },
        infer: extra.llm.gateway,
        debugLog: ctx.debugLog,
        note: ctx.note,
        knowledge: storage.knowledge,
        files: storage.fileStore,
        onLearnNote: extra.learnNote,
        ...(extra.search === undefined ? {} : { search: extra.search }),
        sessionSummary: storage.session,
        ...(extra.onBatchApplied === undefined ? {} : {
            onBatchApplied: (result, batch) => {
                if (batch.scope === OWNER_SCOPE)
                    extra.onBatchApplied?.(result, batch);
            },
        }),
    };
}
