import { type WeatherSettings } from '../../config/weather.js';
import type { SettingsStore } from '../../core/settings.js';
export interface WeatherSettingsStore {
    current(): WeatherSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: WeatherSettings;
    };
}
export declare function createWeatherSettingsStore(options: {
    settings: SettingsStore;
    fallback?: WeatherSettings;
}): WeatherSettingsStore;
