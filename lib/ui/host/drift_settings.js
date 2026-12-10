import { clampMaxGrowth, readDriftSettings } from '../../memory/drift.js';
export function createDriftSettingsStore(deps) {
    return {
        current() {
            return readDriftSettings(deps.settings);
        },
        save(patch) {
            const rec = typeof patch === 'object' && patch !== null ? patch : {};
            const current = readDriftSettings(deps.settings);
            const next = {
                enabled: typeof rec['enabled'] === 'boolean' ? rec['enabled'] : current.enabled,
                maxGrowth: rec['maxGrowth'] === undefined ? current.maxGrowth : clampMaxGrowth(rec['maxGrowth']),
            };
            if (next.enabled === current.enabled && next.maxGrowth === current.maxGrowth) {
                return { ok: false, error: 'no-change' };
            }
            const saved = deps.settings.save('drift', next);
            return saved.ok ? { ok: true, settings: next } : { ok: false, error: saved.error ?? 'drift-failed' };
        },
    };
}
