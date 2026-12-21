import { OWNER_SCOPE } from '../core/scope.js';
import { localClock, localDateKey, localTime } from '../core/time.js';
import { sameThing } from './db/impression_twins.js';
import { summaryKeysOfRecord } from './summary_keys.js';
import { WEATHER_KIND, weatherId } from './weather.js';
import { SESSION_PROJECTION_KIND } from './record_kinds.js';
export { SESSION_PROJECTION_KIND };
export const SESSION_SUMMARY_KIND = 'session';
export const SESSION_SUMMARY_ID = 'latest';
const PROJECTION_ID = 'built';
export const SESSION_GAP_MS = 30 * 60_000;
export const SESSION_SUMMARY_PAGE = 8;
const MAX_TEXT = 240;
function emptyStore() {
    return {
        get: () => undefined,
        list: () => [],
        count: () => 0,
        rebuild: () => 0,
    };
}
function slotOf(from) {
    return `s:${from}`;
}
function titleOf(event) {
    const title = typeof event.title === 'string' ? event.title.replace(/\s+/gu, ' ').trim() : '';
    if (title !== '')
        return title;
    return typeof event.what === 'string' ? event.what.replace(/\s+/gu, ' ').trim() : '';
}
function textOf(events, weather) {
    const prefix = weather === undefined || weather.trim() === '' ? '' : `天气：${weather.trim()}。`;
    let text = prefix;
    const kept = [];
    for (const event of events) {
        const title = titleOf(event);
        if (title === '')
            continue;
        if (kept.some((existing) => sameThing(existing, title)))
            continue;
        kept.push(title);
        const next = text === prefix ? `${text}${title}` : `${text}；${title}`;
        if (next.length > MAX_TEXT) {
            if (text === '')
                text = title.slice(0, MAX_TEXT);
            break;
        }
        text = next;
    }
    if (text === '')
        return '一段对话';
    return text.slice(0, MAX_TEXT);
}
function dayIdsOf(from, to) {
    const first = localDateKey(from);
    const last = localDateKey(to);
    return first === last ? [first] : [...new Set([first, last])];
}
function chatIdsOf(events) {
    return [...new Set(events.flatMap((event) => event.chatIds ?? []).map((id) => id.trim()).filter((id) => id !== ''))];
}
function groupSessions(events) {
    const timed = events
        .map((event) => {
        const start = Date.parse(event.from !== '' ? event.from : event.at);
        const end = Date.parse(event.to !== '' ? event.to : event.at);
        return { event, start, end: Number.isFinite(end) ? Math.max(start, end) : start };
    })
        .filter((row) => Number.isFinite(row.start))
        .sort((left, right) => left.start - right.start || left.end - right.end);
    const groups = [];
    for (const row of timed) {
        const last = groups[groups.length - 1];
        if (last === undefined || row.start - last.end > SESSION_GAP_MS) {
            groups.push({ events: [row.event], start: row.start, end: row.end });
            continue;
        }
        last.events.push(row.event);
        last.end = Math.max(last.end, row.end);
    }
    return groups;
}
export const RECENT_SESSION_SUMMARY_COUNT = 2;
export function todayTimelineLines(store, now, before) {
    const d = new Date(now);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString();
    const currentId = store.get()?.id;
    return store.list(20)
        .filter((row) => row.id !== SESSION_SUMMARY_ID && row.id !== currentId)
        .filter((row) => row.from >= dayStart)
        .filter((row) => before === undefined || row.to <= before)
        .sort((left, right) => left.from.localeCompare(right.from))
        .slice(-3)
        .map((row) => `${localClock(row.from)}–${localClock(row.to)} ${row.text}`);
}
export function recentSessionSummaryLines(store, now = Date.now(), limit = RECENT_SESSION_SUMMARY_COUNT) {
    const size = Math.max(1, Math.min(10, Math.floor(limit)));
    const rows = store.list(size + 1)
        .filter((row) => row.id !== SESSION_SUMMARY_ID && row.text.trim() !== '')
        .slice(0, size)
        .reverse();
    return rows.map((row) => {
        const from = localTime(row.from, now);
        const sameDay = localDateKey(row.from) === localDateKey(row.to);
        const to = sameDay ? localClock(row.to) : localTime(row.to, now);
        const span = from === '' ? '' : to === '' ? from : `${from}–${to}`;
        const text = row.text.trim();
        return span === '' ? text : `${span} ${text}`;
    });
}
export function createSessionSummaryStore(db) {
    if (db === undefined)
        return emptyStore();
    let built = false;
    const fingerprintOf = () => {
        const latest = db.list('event', { scope: OWNER_SCOPE, limit: 1 });
        return { eventCount: db.count('event', OWNER_SCOPE), eventMaxAt: latest[0]?.at ?? '' };
    };
    const latest = () => {
        const rows = db.list(SESSION_SUMMARY_KIND, { scope: OWNER_SCOPE, limit: 5 });
        return rows.find((row) => row.id !== SESSION_SUMMARY_ID) ?? rows[0];
    };
    const rebuild = () => {
        const events = db.list('event', { scope: OWNER_SCOPE, all: true, oldest: true });
        const groups = groupSessions(events);
        const ids = groups.map((group) => slotOf(new Date(group.start).toISOString()));
        db.removeNotIn(SESSION_SUMMARY_KIND, [...ids, SESSION_SUMMARY_ID]);
        for (const group of groups) {
            const from = new Date(group.start).toISOString();
            const to = new Date(group.end).toISOString();
            const weather = typeof db.get === 'function'
                ? db.get(WEATHER_KIND, weatherId(localDateKey(group.start)))?.text
                : undefined;
            const text = textOf(group.events, weather);
            const eventIds = group.events.map((event) => event.id).filter((id) => typeof id === 'string' && id !== '');
            const chatIds = chatIdsOf(group.events);
            const topic = group.events.map(titleOf).find((title) => title !== '')?.slice(0, 24) ?? '一段会话';
            const entry = {
                id: slotOf(from),
                at: to,
                text,
                turns: group.events.reduce((sum, event) => sum + Math.max(0, event.turns), 0),
                from,
                to,
                ...(weather === undefined ? {} : { weather }),
                eventIds,
                chatIds,
                dayIds: dayIdsOf(from, to),
                keys: summaryKeysOfRecord(db, { chatIds, eventIds, from, to, fallback: [text] }),
                topic,
            };
            db.put({
                kind: SESSION_SUMMARY_KIND,
                id: entry.id,
                at: entry.at,
                body: entry,
                text: entry.text,
                scope: OWNER_SCOPE,
                keys: entry.keys,
            });
        }
        built = true;
        db.put({
            kind: SESSION_PROJECTION_KIND,
            id: PROJECTION_ID,
            at: new Date().toISOString(),
            body: { ...fingerprintOf(), at: new Date().toISOString() },
            text: '',
            scope: OWNER_SCOPE,
            skipLayers: true,
            skipBodyFts: true,
        });
        return groups.length;
    };
    const ensureBuilt = () => {
        if (built)
            return;
        const meta = db.get(SESSION_PROJECTION_KIND, PROJECTION_ID);
        const current = fingerprintOf();
        if (meta !== undefined
            && meta.eventCount === current.eventCount
            && (meta.eventMaxAt ?? '') === current.eventMaxAt) {
            built = true;
            return;
        }
        rebuild();
    };
    return {
        get() {
            ensureBuilt();
            return latest();
        },
        list(limit = SESSION_SUMMARY_PAGE, offset = 0) {
            ensureBuilt();
            const size = Math.max(1, Math.min(500, Math.floor(limit)));
            const start = Math.max(0, Math.floor(offset));
            return db.list(SESSION_SUMMARY_KIND, { scope: OWNER_SCOPE, limit: size, offset: start });
        },
        count() {
            ensureBuilt();
            return db.count(SESSION_SUMMARY_KIND, OWNER_SCOPE);
        },
        rebuild,
    };
}
