export function wirePersona(ctx, extra) {
    const { storage, settings: bundle, config, identity, modules } = ctx;
    return {
        runtime: {
            db: storage.handle,
            subjective: extra.subjective,
            version: extra.version,
            onWritten: extra.traceStateWrite,
            note: ctx.note,
        },
        people: {
            records: storage.records,
            people: storage.peopleStore,
            facts: extra.facts,
            firstChatAt: () => storage.chatLog.firstAt(),
            remindPolicy: bundle.remindPolicy,
            labelFor: (source) => identity.labelOf(source),
            personOf: identity.resolve,
            accounts: () => identity.list(),
            unlinkPerson: (id) => identity.unlinkPerson(id),
        },
        drift: { settings: bundle.settings, db: storage.records },
        source: {
            learnedTics: () => extra.ticStore()?.read() ?? [],
            active: () => config.persona.active,
            extended: () => modules.enabled('persona'),
            briefOf: (scope, inner) => extra.briefOf(scope, inner),
        },
    };
}
