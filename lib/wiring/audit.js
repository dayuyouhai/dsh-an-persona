export function wireAudit(ctx) {
    return {
        db: ctx.storage.handle,
        settings: ctx.modelControl.modelSettings,
        personOf: ctx.identity.resolve,
        enabled: () => ctx.modules.enabled('audit'),
        note: ctx.note,
    };
}
