export const MAX_TICS = 12;
export const MAX_TIC_TEXT = 30;
export const MAX_TIC_WHEN = 40;
export const TIC_LINE_LIMIT = 100;
export const TIC_LINE_MAX = 8;
export const TIC_DEFAULTS = { enabled: true };
export function readTicSettings(settings) {
    const raw = settings.read('tic');
    if (raw === undefined || typeof raw !== 'object')
        return { ...TIC_DEFAULTS };
    return { enabled: raw['enabled'] !== false };
}
