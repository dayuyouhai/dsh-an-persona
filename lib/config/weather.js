import { asRecord, pickBoolean, pickClampedNumber, pickString } from './coerce.js';
export const WEATHER_REFRESH_LIMITS = { min: 15, max: 360 };
export const WEATHER_DEFAULTS = {
    enabled: false,
    mode: 'manual',
    city: '',
    district: '',
    lat: null,
    lon: null,
    refreshMinutes: 60,
};
function pickCoordinate(value, min, max) {
    if (typeof value !== 'number' || !Number.isFinite(value))
        return null;
    return Math.min(max, Math.max(min, value));
}
export function resolveWeatherSettings(raw) {
    const record = asRecord(raw);
    const mode = record['mode'] === 'auto' ? 'auto' : 'manual';
    const city = pickString(record['city'], '').replace(/\s+/gu, ' ').trim().slice(0, 40);
    const district = pickString(record['district'], '').replace(/\s+/gu, ' ').trim().slice(0, 30);
    const refreshMinutes = Math.round(pickClampedNumber(record['refreshMinutes'], WEATHER_DEFAULTS.refreshMinutes, WEATHER_REFRESH_LIMITS.min, WEATHER_REFRESH_LIMITS.max));
    return {
        enabled: pickBoolean(record['enabled'], WEATHER_DEFAULTS.enabled),
        mode,
        city,
        district,
        lat: pickCoordinate(record['lat'], -90, 90),
        lon: pickCoordinate(record['lon'], -180, 180),
        refreshMinutes,
    };
}
