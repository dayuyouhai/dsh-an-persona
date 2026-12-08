export function wireTools(ctx) {
    return {
        debug: ctx.debugLog,
        enabled: () => ctx.modules.enabled('tools'),
    };
}
