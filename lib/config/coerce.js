export function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : {};
}
export function pickBoolean(value, fallback) {
    return typeof value === 'boolean' ? value : fallback;
}
export function pickClampedNumber(value, fallback, min, max) {
    if (typeof value !== 'number' || !Number.isFinite(value))
        return fallback;
    return Math.min(max, Math.max(min, value));
}
export function pickString(value, fallback) {
    return typeof value === 'string' ? value : fallback;
}
