export const LIFE_NUMBER_LIMITS = {
    thinkMinutes: { min: 10, max: 90 },
    maxSearchesPerDay: { min: -1, max: 12 },
    maxKeepsPerDay: { min: 0, max: Number.MAX_SAFE_INTEGER },
};
export const LIFE_DEFAULTS = {
    enabled: true,
    thinkMinutes: 60,
    maxSearchesPerDay: 5,
    maxKeepsPerDay: 5,
    quietEnabled: true,
    quietFrom: '22:00',
    quietTo: '08:00',
    worldEnabled: true,
};
function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : {};
}
function pickBoolean(value, fallback) {
    return typeof value === 'boolean' ? value : fallback;
}
function pickString(value, fallback) {
    return typeof value === 'string' ? value : fallback;
}
function pickClampedNumber(value, fallback, min, max) {
    if (typeof value !== 'number' || !Number.isFinite(value))
        return fallback;
    return Math.min(max, Math.max(min, value));
}
function pickClock(value, fallback) {
    const text = pickString(value, fallback).trim();
    return /^(?:[01]\d|2[0-3]):[0-5]\d$/u.test(text) ? text : fallback;
}
export function resolveLifeSettings(raw) {
    const record = asRecord(raw);
    const limits = LIFE_NUMBER_LIMITS;
    const quietFrom = pickClock(record['quietFrom'], LIFE_DEFAULTS.quietFrom);
    const quietTo = pickClock(record['quietTo'], LIFE_DEFAULTS.quietTo);
    const quietEnabled = typeof record['quietEnabled'] === 'boolean'
        ? record['quietEnabled']
        : quietFrom !== quietTo;
    return {
        enabled: pickBoolean(record['enabled'], LIFE_DEFAULTS.enabled),
        thinkMinutes: Math.round(pickClampedNumber(record['thinkMinutes'], LIFE_DEFAULTS.thinkMinutes, limits.thinkMinutes.min, limits.thinkMinutes.max)),
        maxSearchesPerDay: Math.round(pickClampedNumber(record['maxSearchesPerDay'], LIFE_DEFAULTS.maxSearchesPerDay, limits.maxSearchesPerDay.min, limits.maxSearchesPerDay.max)),
        maxKeepsPerDay: Math.round(pickClampedNumber(record['maxKeepsPerDay'], LIFE_DEFAULTS.maxKeepsPerDay, limits.maxKeepsPerDay.min, limits.maxKeepsPerDay.max)),
        quietEnabled,
        quietFrom,
        quietTo,
        worldEnabled: pickBoolean(record['worldEnabled'], LIFE_DEFAULTS.worldEnabled),
    };
}
