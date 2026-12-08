import { CONTEXT_DEFAULTS, resolveContextWindow, saveContextWindow, } from '../../memory/context_window.js';
export function createContextWindowStore(options) {
    let current = resolveContextWindow(options.settings.read('context') ?? options.fallback ?? CONTEXT_DEFAULTS);
    return {
        current: () => current,
        save(patch) {
            const result = saveContextWindow({ settings: options.settings, current, patch });
            if (result.ok && result.window !== undefined)
                current = result.window;
            return result;
        },
    };
}
