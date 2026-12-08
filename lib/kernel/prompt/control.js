import { resolveModulesSettings } from '../settings.js';
export function createPromptControl(store, modules) {
    const read = () => resolveModulesSettings(store.read('modules'));
    return {
        enabled: (id) => modules.enabledForPrompt(id) && !(read().promptDisabled ?? []).includes(id),
        order: (id, phase) => read().prompt?.[phase]?.[id],
        text: (id) => read().promptText?.[id],
        overrides: () => ({
            system: { ...(read().prompt?.system ?? {}) },
            user: { ...(read().prompt?.user ?? {}) },
        }),
    };
}
