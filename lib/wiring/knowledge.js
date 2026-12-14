export function wireKnowledge(ctx, extra) {
    const { storage, settings: bundle, config, modules } = ctx;
    return {
        knowledge: storage.knowledge,
        files: storage.fileStore,
        infer: ctx.infer(),
        sessionSummary: storage.session,
        day: storage.day,
        ...(extra.tic === undefined ? {} : { ticQueue: (input) => { extra.tic?.queue(input); } }),
        ledger: storage.ledger,
        note: ctx.note,
        trace: extra.traceLearn,
        syncVectors: () => { void extra.syncVectors(); },
        hasSearchModel: () => ctx.modelControl.searchModelMode() === 'custom',
        ...(extra.search === undefined ? {} : { search: extra.search }),
        ...(modules.enabled('knowledge')
            ? { autoLearn: { settings: () => bundle.learnSettings.current(), active: () => config.persona.active } }
            : {}),
    };
}
