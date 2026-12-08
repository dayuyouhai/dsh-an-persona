import { OWNER_SCOPE } from '../core/scope.js';
import { summaryKeysOfRecord } from './summary_keys.js';
export const DAILY_DIARY_KIND = 'diary';
export const DAILY_DIARY_PAGE = 2;
const MAX_TITLE = 60;
const MAX_TEXT = 4000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function diaryId(date) {
    return `diary-${date}`;
}
export function dailyDiaryFinal(entry) {
    return entry !== undefined && entry.status !== 'draft';
}
function cleanText(value) {
    return value.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXT);
}
function cleanTitle(value) {
    const flat = (value ?? '').replace(/\s+/gu, ' ').trim();
    return flat === '' ? '今天的日记' : flat.slice(0, MAX_TITLE);
}
function cleanTrace(value) {
    if (value === undefined)
        return undefined;
    const ids = (list) => [...new Set(list.map((id) => id.trim()).filter((id) => id !== ''))].slice(0, 300);
    const eventIds = ids(value.eventIds);
    const chatIds = ids(value.chatIds);
    const dayId = typeof value.dayId === 'string' ? value.dayId.trim().slice(0, 40) : '';
    if (eventIds.length === 0 && chatIds.length === 0 && dayId === '')
        return undefined;
    return {
        ...(dayId === '' ? {} : { dayId }),
        eventIds,
        chatIds,
    };
}
function emptyStore() {
    return {
        get: () => undefined,
        has: () => false,
        list: () => [],
        count: () => 0,
        latestDraft: () => undefined,
        put: () => undefined,
    };
}
export function createDailyDiaryStore(db) {
    if (db === undefined)
        return emptyStore();
    const store = {
        get(date) {
            if (!DATE_RE.test(date))
                return undefined;
            return db.get(DAILY_DIARY_KIND, diaryId(date));
        },
        has(date) {
            return store.get(date) !== undefined;
        },
        list(limit = DAILY_DIARY_PAGE, offset = 0) {
            const size = Math.max(1, Math.min(500, Math.floor(limit)));
            const start = Math.max(0, Math.floor(offset));
            return db.list(DAILY_DIARY_KIND, { scope: OWNER_SCOPE, all: true })
                .filter(dailyDiaryFinal)
                .sort((left, right) => right.date.localeCompare(left.date))
                .slice(start, start + size);
        },
        count() {
            return db.list(DAILY_DIARY_KIND, { scope: OWNER_SCOPE, all: true })
                .filter(dailyDiaryFinal)
                .length;
        },
        latestDraft() {
            return db.list(DAILY_DIARY_KIND, { scope: OWNER_SCOPE, all: true })
                .filter((entry) => entry.status === 'draft')
                .sort((left, right) => right.at.localeCompare(left.at))[0];
        },
        put(input) {
            if (!DATE_RE.test(input.date))
                return undefined;
            const text = cleanText(input.text);
            if (text === '')
                return undefined;
            const trace = cleanTrace(input.trace);
            const status = input.status ?? 'final';
            const at = input.at ?? new Date().toISOString();
            const title = cleanTitle(input.title);
            const dayStartMs = Date.parse(`${input.date}T00:00:00`);
            const window = Number.isFinite(dayStartMs)
                ? {
                    from: new Date(dayStartMs).toISOString(),
                    to: new Date(dayStartMs + 24 * 60 * 60 * 1_000 - 1).toISOString(),
                }
                : {};
            const keys = summaryKeysOfRecord(db, {
                ...window,
                chatIds: trace?.chatIds,
                eventIds: trace?.eventIds,
                fallback: [title, text.slice(0, 300)],
            });
            const entry = {
                id: diaryId(input.date),
                date: input.date,
                at,
                title,
                text,
                keys,
                topic: title,
                sources: {
                    mind: Math.max(0, Math.floor(input.sources.mind)),
                    events: Math.max(0, Math.floor(input.sources.events)),
                    learn: Math.max(0, Math.floor(input.sources.learn)),
                    chat: Math.max(0, Math.floor(input.sources.chat)),
                    ...(input.sources.sections === undefined
                        ? {}
                        : { sections: Math.max(0, Math.floor(input.sources.sections)) }),
                },
                status,
                updatedAt: at,
                ...(status === 'final' ? { finalAt: input.finalAt ?? at } : {}),
                ...(trace === undefined ? {} : { trace }),
                ...(input.model === undefined || input.model.trim() === '' ? {} : { model: input.model.trim().slice(0, 120) }),
            };
            db.put({
                kind: DAILY_DIARY_KIND,
                id: entry.id,
                at: entry.at,
                body: entry,
                text: `${entry.title}\n${entry.text}`,
                scope: OWNER_SCOPE,
                keys,
            });
            return entry;
        },
    };
    return store;
}
