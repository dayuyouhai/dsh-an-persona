import { resolveLearnAutoSettings } from '../../core/learn_auto.js';
export function createLearnAutoSettingsStore(options) {
    let current = resolveLearnAutoSettings(options.settings.read('learn') ?? options.fallback ?? {});
    return {
        current: () => current,
        save(patch) {
            const raw = typeof patch === 'object' && patch !== null && !Array.isArray(patch)
                ? patch
                : {};
            const next = resolveLearnAutoSettings({ ...current, ...raw });
            if (JSON.stringify(next) === JSON.stringify(current)) {
                return { ok: false, error: 'no-valid-field' };
            }
            const written = options.settings.save('learn', next);
            if (written.ok)
                current = next;
            return written.ok ? { ok: true, settings: next } : { ok: false, error: written.error };
        },
    };
}
