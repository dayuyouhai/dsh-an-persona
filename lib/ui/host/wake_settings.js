import { resolveWakeSettings } from '../../config/schema.js';
import { LEDGER_KEYS } from '../../memory/db/ledger.js';
export function createWakeSettingsStore(options) {
    let current = resolveWakeSettings(options.settings.read('wake') ?? options.fallback);
    const read = () => options.ledger.read(LEDGER_KEYS.wake) ?? {};
    const patch = (change) => {
        options.ledger.update(LEDGER_KEYS.wake, (prev) => ({ ...(prev ?? {}), ...change }));
    };
    return {
        current: () => current,
        lastWakeAt: () => read().lastWakeAt,
        markWake(at) {
            patch({ lastWakeAt: at });
        },
        save(patch) {
            const raw = typeof patch === 'object' && patch !== null && !Array.isArray(patch)
                ? patch
                : {};
            const next = resolveWakeSettings({ ...current, ...raw });
            if (JSON.stringify(next) === JSON.stringify(current)) {
                return { ok: false, error: 'no-valid-field' };
            }
            const written = options.settings.save('wake', next);
            if (written.ok)
                current = next;
            return written.ok ? { ok: true, settings: next } : { ok: false, error: written.error };
        },
    };
}
