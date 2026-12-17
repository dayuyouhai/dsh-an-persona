import { DAY_SUMMARY_MAX_SECTIONS } from '../../memory/day_summary.js';
import { CUES_VERSION, cleanCues } from '../../memory/day_cues.js';
const MAX_HEADLINE = 30;
const MAX_TITLE = 20;
const MAX_SUMMARY = 300;
function clip(value, max) {
    const flat = value.replace(/\s+/gu, ' ').trim();
    return flat.length <= max ? flat : flat.slice(0, max);
}
function stampOr(value, fallback) {
    return Number.isFinite(Date.parse(value)) ? value : fallback;
}
function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : undefined;
}
function refsOf(value) {
    if (!Array.isArray(value))
        return [];
    const out = [];
    for (const item of value) {
        const number = typeof item === 'number' ? item : typeof item === 'string' ? Number(item) : Number.NaN;
        if (Number.isInteger(number) && number > 0)
            out.push(number);
    }
    return [...new Set(out)];
}
function cleanedJson(raw) {
    const cleaned = raw
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
    if (cleaned === '')
        return undefined;
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end <= start)
        return undefined;
    return cleaned.slice(start, end + 1);
}
export function parseRaw(raw) {
    const text = cleanedJson(raw);
    if (text === undefined)
        return undefined;
    let parsed;
    try {
        parsed = JSON.parse(text);
    }
    catch {
        return undefined;
    }
    const root = asRecord(parsed);
    if (root === undefined || !Array.isArray(root.sections))
        return undefined;
    const sections = [];
    for (const item of root.sections) {
        const section = asRecord(item);
        if (section === undefined)
            continue;
        const title = typeof section.title === 'string' ? section.title.trim() : '';
        const summary = typeof section.summary === 'string' ? section.summary.trim() : '';
        const events = refsOf(section.events);
        if (summary === '' || events.length === 0)
            continue;
        sections.push({ title, summary, events, cues: cleanCues(section.cues) });
    }
    return {
        headline: typeof root.headline === 'string' ? root.headline.trim() : '',
        sections,
    };
}
export function parseSection(raw) {
    const text = cleanedJson(raw);
    if (text === undefined)
        return undefined;
    let parsed;
    try {
        parsed = JSON.parse(text);
    }
    catch {
        return undefined;
    }
    const root = asRecord(parsed);
    if (root === undefined)
        return undefined;
    const candidate = Array.isArray(root.sections) ? asRecord(root.sections[0]) : root;
    if (candidate === undefined)
        return undefined;
    const title = typeof candidate.title === 'string' ? candidate.title.trim() : '';
    const summary = typeof candidate.summary === 'string' ? candidate.summary.trim() : '';
    const events = refsOf(candidate.events);
    if (summary === '' || events.length === 0)
        return undefined;
    return { title, summary, events, cues: cleanCues(candidate.cues) };
}
function spanOf(events, indexes) {
    let startMs = Number.POSITIVE_INFINITY;
    let endMs = Number.NEGATIVE_INFINITY;
    for (const index of indexes) {
        const event = events[index];
        if (event === undefined)
            continue;
        const start = Date.parse(event.from);
        const end = Date.parse(event.to);
        const at = Date.parse(event.at);
        const safeStart = Number.isFinite(start) ? start : Number.isFinite(at) ? at : 0;
        const safeEnd = Number.isFinite(end) ? end : Number.isFinite(at) ? at : safeStart;
        startMs = Math.min(startMs, Math.min(safeStart, safeEnd));
        endMs = Math.max(endMs, Math.max(safeStart, safeEnd));
    }
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
        const fallback = new Date().toISOString();
        return { from: fallback, to: fallback, startMs: Date.parse(fallback) };
    }
    return { from: new Date(startMs).toISOString(), to: new Date(endMs).toISOString(), startMs };
}
function eventSummary(events, indexes) {
    const text = indexes
        .map((index) => events[index])
        .filter((event) => event !== undefined)
        .map((event) => `${event.title === '' ? '一件事' : event.title}：${event.what}`)
        .join('；');
    return clip(text, MAX_SUMMARY) || '其余的事';
}
function sectionOf(events, indexes, title, summary, cues = []) {
    const span = spanOf(events, indexes);
    const weights = indexes
        .map((index) => events[index]?.weight)
        .filter((weight) => typeof weight === 'number');
    const eventIds = indexes
        .map((index) => events[index]?.id)
        .filter((id) => typeof id === 'string' && id !== '');
    const chatIds = [...new Set(indexes.flatMap((index) => events[index]?.chatIds ?? []).filter((id) => id.trim() !== ''))];
    return {
        title: clip(title, MAX_TITLE) || '一段',
        summary: clip(summary, MAX_SUMMARY),
        eventIndexes: indexes,
        eventIds,
        chatIds,
        from: span.from,
        to: span.to,
        startMs: span.startMs,
        weight: weights.length === 0 ? 3 : Math.max(...weights),
        cues: cleanCues(cues),
    };
}
function mergeSection(left, right) {
    const indexes = [...new Set([...left.eventIndexes, ...right.eventIndexes])].sort((a, b) => a - b);
    const cuesVersion = left.cuesVersion !== undefined && left.cuesVersion === right.cuesVersion
        ? left.cuesVersion
        : undefined;
    return {
        title: clip(`${left.title}、${right.title}`, MAX_TITLE),
        summary: clip(`${left.summary}；${right.summary}`, MAX_SUMMARY),
        eventIndexes: indexes,
        eventIds: [...new Set([...left.eventIds, ...right.eventIds])],
        chatIds: [...new Set([...left.chatIds, ...right.chatIds])],
        from: new Date(Math.min(Date.parse(left.from), Date.parse(right.from))).toISOString(),
        to: new Date(Math.max(Date.parse(left.to), Date.parse(right.to))).toISOString(),
        startMs: Math.min(left.startMs, right.startMs),
        weight: Math.max(left.weight, right.weight),
        cues: cleanCues([...left.cues, ...right.cues]),
        ...(cuesVersion === undefined ? {} : { cuesVersion }),
    };
}
export function buildEntry(raw, events) {
    const assigned = new Set();
    const working = [];
    for (const section of raw.sections) {
        const indexes = [];
        for (const ref of section.events) {
            const index = ref - 1;
            if (index < 0 || index >= events.length || assigned.has(index))
                continue;
            assigned.add(index);
            indexes.push(index);
        }
        if (indexes.length === 0)
            continue;
        working.push(sectionOf(events, indexes, section.title, section.summary, section.cues));
    }
    const missing = events.map((_, index) => index).filter((index) => !assigned.has(index));
    if (missing.length > 0) {
        working.push(sectionOf(events, missing, '其余的事', eventSummary(events, missing)));
    }
    working.sort((left, right) => left.startMs - right.startMs || left.eventIndexes[0] - right.eventIndexes[0]);
    while (working.length > DAY_SUMMARY_MAX_SECTIONS) {
        let best = 0;
        let bestSize = Number.POSITIVE_INFINITY;
        for (let index = 0; index < working.length - 1; index += 1) {
            const size = working[index].eventIndexes.length + working[index + 1].eventIndexes.length;
            if (size < bestSize) {
                best = index;
                bestSize = size;
            }
        }
        const merged = mergeSection(working[best], working[best + 1]);
        working.splice(best, 2, merged);
    }
    const sections = working.map((section) => ({
        from: section.from,
        to: section.to,
        title: section.title,
        summary: section.summary,
        eventIds: section.eventIds,
        ...(section.chatIds.length === 0 ? {} : { chatIds: section.chatIds }),
        weight: section.weight,
        ...(section.cues.length === 0 ? {} : { cues: section.cues, cuesVersion: CUES_VERSION }),
    }));
    const headline = clip(raw.headline, MAX_HEADLINE) || sections[0]?.title || '这一天';
    return { headline, sections };
}
export function buildSection(raw, events, from, to) {
    const indexes = events.map((_, index) => index);
    const assigned = new Set();
    for (const ref of raw.events) {
        const index = ref - 1;
        if (index >= 0 && index < events.length)
            assigned.add(index);
    }
    const missing = indexes.filter((index) => !assigned.has(index));
    const summary = missing.length === 0
        ? raw.summary
        : `${raw.summary}；${eventSummary(events, missing)}`;
    const section = sectionOf(events, indexes, raw.title, summary, raw.cues);
    section.from = stampOr(from, section.from);
    section.to = stampOr(to, section.to);
    if (section.cues.length > 0)
        section.cuesVersion = CUES_VERSION;
    return section;
}
export function resolveModelName(model) {
    const name = [model.provider, model.model].filter((part) => part !== undefined && part !== '');
    return name.length === 0 ? undefined : name.join('/');
}
