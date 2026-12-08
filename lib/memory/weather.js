import { OWNER_SCOPE } from '../core/scope.js';
export const WEATHER_KIND = 'weather';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function weatherId(date) {
    return `weather-${date}`;
}
function emptyStore() {
    return { get: () => undefined, put: () => undefined };
}
export function createWeatherStore(db) {
    if (db === undefined)
        return emptyStore();
    const store = {
        get(date) {
            if (!DATE_RE.test(date))
                return undefined;
            return db.get(WEATHER_KIND, weatherId(date));
        },
        put(input) {
            if (!DATE_RE.test(input.date))
                return undefined;
            const city = input.city.replace(/\s+/gu, ' ').trim().slice(0, 40);
            const district = (input.district ?? '').replace(/\s+/gu, ' ').trim().slice(0, 40);
            const text = input.text.replace(/\s+/gu, ' ').trim().slice(0, 80);
            const sourceUrl = (input.sourceUrl ?? '').trim().slice(0, 300);
            const sourceTitle = (input.sourceTitle ?? '').replace(/\s+/gu, ' ').trim().slice(0, 160);
            const sourceSnippet = (input.sourceSnippet ?? '').replace(/\s+/gu, ' ').trim().slice(0, 300);
            if (city === '' || text === '')
                return undefined;
            const entry = {
                id: weatherId(input.date),
                date: input.date,
                city,
                district,
                text,
                fetchedAt: input.fetchedAt ?? new Date().toISOString(),
                ...(sourceUrl === '' ? {} : { sourceUrl }),
                ...(sourceTitle === '' ? {} : { sourceTitle }),
                ...(sourceSnippet === '' ? {} : { sourceSnippet }),
            };
            db.put({ kind: WEATHER_KIND, id: entry.id, at: entry.fetchedAt, body: entry, text: entry.text, scope: OWNER_SCOPE });
            return entry;
        },
    };
    return store;
}
