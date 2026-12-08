import { resolveDiarySettings } from '../../config/schema.js';
export function createDiarySettingsStore(options) {
    let current = resolveDiarySettings(options.settings.read('diary') ?? options.fallback);
    return {
        current: () => current,
        save(patch) {
            const raw = typeof patch === 'object' && patch !== null && !Array.isArray(patch)
                ? patch
                : {};
            const next = resolveDiarySettings({ ...current, ...raw });
            if (JSON.stringify(next) === JSON.stringify(current)) {
                return { ok: false, error: 'no-valid-field' };
            }
            const written = options.settings.save('diary', next);
            if (written.ok)
                current = next;
            return written.ok ? { ok: true, settings: next } : { ok: false, error: written.error };
        },
    };
}
