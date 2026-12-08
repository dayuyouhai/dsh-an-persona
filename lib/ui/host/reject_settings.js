import { resolveRejectSettings } from '../../config/reject.js';
export function createRejectSettingsStore(options) {
    let current = resolveRejectSettings(options.settings.read('reject') ?? options.fallback);
    return {
        current: () => current,
        save(patch) {
            const raw = typeof patch === 'object' && patch !== null && !Array.isArray(patch)
                ? patch
                : {};
            const next = resolveRejectSettings({ ...current, ...raw });
            if (JSON.stringify(next) === JSON.stringify(current)) {
                return { ok: false, error: 'no-valid-field' };
            }
            const written = options.settings.save('reject', next);
            if (written.ok)
                current = next;
            return written.ok ? { ok: true, settings: next } : { ok: false, error: written.error };
        },
    };
}
