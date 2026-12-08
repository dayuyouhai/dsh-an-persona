import { localDateKey, localHour, localMinute } from '../../core/time.js';
const DAY_MS = 24 * 60 * 60 * 1_000;
export const DAILY_CLOSE_MINUTE = 10;
export const DAILY_CATCHUP_DAYS = 3;
export const DAILY_DIARY_BACKFILL_DAYS = 7;
export function dailyTarget(now) {
    const hour = localHour(now);
    const minute = localMinute(now);
    const today = localDateKey(now);
    if (today === '')
        return undefined;
    if (hour < 2 && (hour > 0 || minute >= DAILY_CLOSE_MINUTE)) {
        return { date: localDateKey(now - DAY_MS), phase: 'yesterday' };
    }
    return undefined;
}
export function completedDates(now, days = DAILY_CATCHUP_DAYS, limit = 7) {
    const count = Math.max(0, Math.min(limit, Math.floor(days)));
    const dates = [];
    for (let offset = 1; offset <= count; offset += 1) {
        const date = localDateKey(now - offset * DAY_MS);
        if (date !== '')
            dates.push(date);
    }
    return dates;
}
