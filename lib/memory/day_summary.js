import { OWNER_SCOPE } from '../core/scope.js';
import { localDateKey } from '../core/time.js';
import { clampWeight } from './events.js';
import { summaryKeysOfRecord } from './summary_keys.js';
import { cleanCues, cuePartsOfDay } from './day_cues.js';
export const DAY_SUMMARY_KIND = 'day';
export const DAY_SUMMARY_PAGE = 8;
export const DAY_SUMMARY_MAX_SECTIONS = 8;
const MAX_HEADLINE = 30;
const MAX_TITLE = 20;
const MAX_SUMMARY = 300;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function daySummaryId(date) {
    return `day-${date}`;
}
function flat(value) {
    return value.replace(/\s+/gu, ' ').trim();
}
function clip(value, max) {
    return flat(value).slice(0, max);
}
export function daySummaryFinal(entry) {
    return entry !== undefined && entry.status !== 'draft';
}
function mergeDaySections(left, right) {
    const from = Date.parse(left.from);
    const rightFrom = Date.parse(right.from);
    const to = Date.parse(left.to);
    const rightTo = Date.parse(right.to);
    const start = Number.isFinite(from) && Number.isFinite(rightFrom) ? Math.min(from, rightFrom) : left.from;
    const end = Number.isFinite(to) && Number.isFinite(rightTo) ? Math.max(to, rightTo) : right.to;
    const cues = cleanCues([...(left.cues ?? []), ...(right.cues ?? [])]);
    const cuesVersion = left.cuesVersion !== undefined && left.cuesVersion === right.cuesVersion
        ? left.cuesVersion
        : undefined;
    return {
        id: left.id,
        from: new Date(start).toISOString(),
        to: new Date(end).toISOString(),
        title: clip(`${left.title}、${right.title}`, MAX_TITLE),
        summary: clip(`${left.summary}；${right.summary}`, MAX_SUMMARY),
        eventIds: [...new Set([...left.eventIds, ...right.eventIds])],
        ...(left.chatIds === undefined && right.chatIds === undefined
            ? {}
            : { chatIds: [...new Set([...(left.chatIds ?? []), ...(right.chatIds ?? [])])] }),
        weight: Math.max(left.weight, right.weight),
        keys: [...new Set([...(left.keys ?? []), ...(right.keys ?? [])])],
        topic: left.topic ?? left.title,
        ...(cues.length === 0 ? {} : { cues }),
        ...(cuesVersion === undefined ? {} : { cuesVersion }),
    };
}
function capDaySections(sections) {
    const out = [...sections];
    while (out.length > DAY_SUMMARY_MAX_SECTIONS) {
        let best = 0;
        let bestSize = Number.POSITIVE_INFINITY;
        for (let index = 0; index < out.length - 1; index += 1) {
            const size = out[index].summary.length + out[index + 1].summary.length;
            if (size < bestSize) {
                best = index;
                bestSize = size;
            }
        }
        out.splice(best, 2, mergeDaySections(out[best], out[best + 1]));
    }
    return out;
}
function stampOr(value, fallback) {
    return Number.isFinite(Date.parse(value)) ? value : fallback;
}
function emptyStore() {
    return {
        get: () => undefined,
        has: () => false,
        list: () => [],
        count: () => 0,
        page: () => ({ rows: [], total: 0 }),
        put: () => undefined,
    };
}
export function createDaySummaryStore(db) {
    if (db === undefined)
        return emptyStore();
    const store = {
        get(date) {
            if (!DATE_RE.test(date))
                return undefined;
            return db.get(DAY_SUMMARY_KIND, daySummaryId(date));
        },
        has(date) {
            return store.get(date) !== undefined;
        },
        list(limit = DAY_SUMMARY_PAGE, offset = 0) {
            const size = Math.max(1, Math.min(500, Math.floor(limit)));
            const start = Math.max(0, Math.floor(offset));
            return db.list(DAY_SUMMARY_KIND, { scope: OWNER_SCOPE, all: true })
                .sort((left, right) => right.date.localeCompare(left.date))
                .slice(start, start + size);
        },
        count() {
            return db.count(DAY_SUMMARY_KIND, OWNER_SCOPE);
        },
        page(limit = DAY_SUMMARY_PAGE, offset = 0) {
            const size = Math.max(1, Math.min(500, Math.floor(limit)));
            const start = Math.max(0, Math.floor(offset));
            const rows = [];
            for (const day of db.list(DAY_SUMMARY_KIND, { scope: OWNER_SCOPE, all: true })
                .sort((left, right) => right.date.localeCompare(left.date))) {
                const sections = Array.isArray(day.sections) ? day.sections : [];
                for (const section of sections) {
                    rows.push({
                        ...section,
                        date: day.date,
                        headline: day.headline,
                        status: day.status === 'draft' ? 'draft' : 'final',
                    });
                }
            }
            return { rows: rows.slice(start, start + size), total: rows.length };
        },
        put(input) {
            if (!DATE_RE.test(input.date))
                return undefined;
            const at = input.at ?? new Date().toISOString();
            const rawSections = [];
            for (const raw of input.sections) {
                const title = clip(raw.title, MAX_TITLE);
                const summary = clip(raw.summary, MAX_SUMMARY);
                const eventIds = [...new Set(raw.eventIds.map((id) => id.trim()).filter((id) => id !== ''))];
                const chatIds = [...new Set((raw.chatIds ?? []).map((id) => id.trim()).filter((id) => id !== ''))];
                if (title === '' || summary === '' || eventIds.length === 0)
                    continue;
                const from = stampOr(raw.from, at);
                const to = stampOr(raw.to, at);
                const cues = cleanCues(raw.cues);
                const rawVersion = typeof raw.cuesVersion === 'number' && Number.isFinite(raw.cuesVersion) && raw.cuesVersion >= 0
                    ? Math.floor(raw.cuesVersion)
                    : undefined;
                rawSections.push({
                    id: raw.id === undefined || raw.id.trim() === '' ? `s${rawSections.length + 1}` : raw.id.trim().slice(0, 20),
                    from,
                    to,
                    title,
                    summary,
                    eventIds,
                    ...(chatIds.length === 0 ? {} : { chatIds }),
                    weight: clampWeight(raw.weight),
                    keys: summaryKeysOfRecord(db, { chatIds, eventIds, from, to, fallback: [title, summary] }),
                    topic: title,
                    ...(cues.length === 0 ? {} : { cues }),
                    ...(rawVersion === undefined ? {} : { cuesVersion: rawVersion }),
                });
            }
            const sections = capDaySections(rawSections);
            if (sections.length === 0)
                return undefined;
            const status = input.status ?? 'final';
            const headline = clip(input.headline ?? '', MAX_HEADLINE) || sections[0]?.title || '这一天';
            const eventIds = new Set(sections.flatMap((section) => section.eventIds));
            const keys = [...new Set(sections.flatMap((section) => section.keys ?? []))];
            const cues = cleanCues(sections.flatMap((section) => section.cues ?? []));
            const entry = {
                id: daySummaryId(input.date),
                date: input.date,
                at,
                headline,
                sections,
                sources: {
                    events: eventIds.size,
                    sections: sections.length,
                },
                status,
                updatedAt: at,
                keys,
                topic: headline,
                ...(cues.length === 0 ? {} : { cues }),
                ...(status === 'final' ? { finalAt: input.finalAt ?? at } : {}),
                ...(input.model === undefined || input.model.trim() === ''
                    ? {}
                    : { model: input.model.trim().slice(0, 120) }),
            };
            db.put({
                kind: DAY_SUMMARY_KIND,
                id: entry.id,
                at: entry.at,
                body: entry,
                text: [entry.headline, ...entry.sections.map((section) => `${section.title}\n${section.summary}`)].join('\n'),
                scope: OWNER_SCOPE,
                keys,
                keyParts: [
                    { part: 'day', keys },
                    ...sections.map((section) => ({ part: section.id, keys: section.keys ?? [] })),
                ],
                cueParts: cuePartsOfDay(entry),
            });
            return entry;
        },
    };
    return store;
}
export function dayDigestLines(store, now = Date.now(), days = 2) {
    const labels = ['昨天', '前天', '大前天'];
    const lines = [];
    for (let offset = 1; offset <= Math.max(0, Math.min(3, days)); offset += 1) {
        const date = localDateKey(now - offset * 24 * 60 * 60 * 1_000);
        const entry = store.get(date);
        if (entry === undefined)
            continue;
        const sections = entry.sections.slice(0, 3).map((section) => {
            return `${clip(section.title, MAX_TITLE)}：${flat(section.summary).slice(0, 80)}`;
        });
        const label = labels[offset - 1] ?? `${offset}天前`;
        lines.push(`${label}（${date.slice(5)}）：${entry.headline}${sections.length === 0 ? '' : `；${sections.join('；')}`}`);
    }
    return lines;
}
