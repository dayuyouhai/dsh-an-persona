import { readTicSettings } from '../../core/tic.js';
export function createTicSettingsStore(deps) {
    return {
        current() {
            return readTicSettings(deps.settings);
        },
        save(patch) {
            const rec = typeof patch === 'object' && patch !== null ? patch : {};
            const current = readTicSettings(deps.settings);
            const next = {
                enabled: typeof rec['enabled'] === 'boolean' ? rec['enabled'] : current.enabled,
            };
            if (next.enabled === current.enabled)
                return { ok: false, error: 'no-change' };
            const saved = deps.settings.save('tic', next);
            return saved.ok ? { ok: true, settings: next } : { ok: false, error: saved.error ?? 'tic-failed' };
        },
    };
}
