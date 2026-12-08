export interface WeatherSettings {
    enabled: boolean;
    mode: 'auto' | 'manual';
    city: string;
    district: string;
    lat: number | null;
    lon: number | null;
    refreshMinutes: number;
}
export declare const WEATHER_REFRESH_LIMITS: {
    readonly min: 15;
    readonly max: 360;
};
export declare const WEATHER_DEFAULTS: WeatherSettings;
export declare function resolveWeatherSettings(raw: unknown): WeatherSettings;
