import { resolveWeatherSettings, WEATHER_DEFAULTS } from '../../config/weather.js';
export function createWeatherSettingsStore(options) {
    let current = resolveWeatherSettings(options.settings.read('weather') ?? options.fallback ?? WEATHER_DEFAULTS);
    return {
        current: () => current,
        save(patch) {
            const raw = typeof patch === 'object' && patch !== null && !Array.isArray(patch)
                ? patch
                : {};
            const next = resolveWeatherSettings({ ...current, ...raw });
            if (JSON.stringify(next) === JSON.stringify(current)) {
                return { ok: false, error: 'no-valid-field' };
            }
            const written = options.settings.save('weather', next);
            if (written.ok)
                current = next;
            return written.ok ? { ok: true, settings: next } : { ok: false, error: written.error };
        },
    };
}
