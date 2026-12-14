import { asRecord, pickBoolean, pickClampedNumber } from './coerce.js';
export const REJECT_NUMBER_LIMITS = {
    retries: { min: 0, max: 3 },
};
export const REJECT_DEFAULTS = {
    enabled: false,
    retries: 1,
};
export function resolveRejectSettings(raw) {
    const record = asRecord(raw);
    const limits = REJECT_NUMBER_LIMITS;
    return {
        enabled: pickBoolean(record['enabled'], REJECT_DEFAULTS.enabled),
        retries: Math.round(pickClampedNumber(record['retries'], REJECT_DEFAULTS.retries, limits.retries.min, limits.retries.max)),
    };
}
