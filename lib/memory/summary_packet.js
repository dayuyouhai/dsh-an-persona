import { localDateKey } from '../core/time.js';
import { mergeChats, matchesText, needsOf, selectQuotes } from './summary_packet_quotes.js';
const MAX_PACKETS = 2;
const MAX_RESOLVE = 80;
function unique(values) {
    return [...new Set(values)];
}
function inWindow(from, to, since, until) {
    if (since !== undefined && to < since)
        return false;
    if (until !== undefined && from > until)
        return false;
    return true;
}
function readRawChats(input, since, until, limit) {
    const chat = input.chat;
    if (chat === undefined)
        return [];
    try {
        if (since === undefined && until === undefined) {
            const rows = chat.recent?.(limit) ?? chat.all().slice(-limit);
            return [...rows].sort((left, right) => left.at.localeCompare(right.at));
        }
        if (chat.range !== undefined) {
            return [...chat.range(since, until, limit)].sort((left, right) => left.at.localeCompare(right.at));
        }
        return chat
            .all()
            .filter((row) => (since === undefined || row.at >= since) && (until === undefined || row.at <= until))
            .slice(-limit);
    }
    catch {
        return [];
    }
}
function resolveRows(ids, ctx) {
    const out = [];
    const seen = new Set();
    for (const id of ids) {
        if (out.length >= MAX_RESOLVE)
            break;
        if (id === '' || seen.has(id))
            continue;
        seen.add(id);
        const row = ctx.chatById?.(id);
        if (row !== undefined)
            out.push(row);
    }
    return out;
}
function makePacket(input) {
    const matched = input.ctx.query === '' ? [] : input.rows.filter((row) => matchesText(row.text, needsOf(input.ctx.query)));
    const chats = selectQuotes(input.rows, input.ctx.query, input.ctx.maxQuotes, input.sessions);
    const full = input.rows.length > 0 && chats.length >= Math.min(input.ctx.maxQuotes, input.rows.length);
    const coverage = matched.length === 0 && input.ctx.query !== '' ? 'partial' : full ? 'full' : 'partial';
    const selected = new Set(chats.map((chat) => chat.id));
    return {
        key: input.key,
        level: input.level,
        date: input.date,
        from: input.from,
        to: input.to,
        title: input.title,
        text: input.text,
        sections: input.sections,
        sessions: input.sessions,
        chats,
        counts: { sessions: input.sessions.length, chats: input.rows.length },
        coverage,
        focus: matched[0]?.text ?? input.sessions[0]?.text ?? input.title,
        matchCount: matched.length,
        pointers: input.rows.filter((row) => !selected.has(row.id)).map((row) => row.id).slice(0, 4),
        maxChars: input.ctx.maxChars,
    };
}
function sessionsOfSection(section, ctx) {
    return section.childKeys
        .map((key) => ctx.index.node(key))
        .filter((node) => node !== undefined && node.level === 'session')
        .sort((left, right) => left.from.localeCompare(right.from))
        .map((node) => ({ key: node.key, from: node.from, to: node.to, text: node.text }));
}
function packetFromSection(section, ctx, extraChats = []) {
    const sessions = sessionsOfSection(section, ctx);
    const sessionChatIds = section.childKeys
        .map((key) => ctx.index.node(key))
        .filter((node) => node !== undefined && node.level === 'session')
        .flatMap((node) => node.chatIds);
    const raw = ctx.rawChats.filter((row) => row.at >= section.from && row.at <= section.to);
    const rows = mergeChats([
        ...resolveRows([...section.chatIds, ...sessionChatIds], ctx),
        ...raw,
        ...extraChats,
    ]);
    return makePacket({
        level: 'section',
        key: section.key,
        date: section.date,
        from: section.from,
        to: section.to,
        title: section.title,
        text: section.text,
        sections: [],
        sessions,
        rows,
        ctx,
    });
}
function packetFromSession(node, ctx, extraChats = []) {
    const raw = ctx.rawChats.filter((row) => row.at >= node.from && row.at <= node.to);
    const rows = mergeChats([...resolveRows(node.chatIds, ctx), ...raw, ...extraChats]);
    return makePacket({
        level: 'session',
        key: node.key,
        date: node.date,
        from: node.from,
        to: node.to,
        title: node.title,
        text: node.text,
        sections: [],
        sessions: [{ key: node.key, from: node.from, to: node.to, text: node.text }],
        rows,
        ctx,
    });
}
function packetFromDay(day, sections, ctx, extraChats = []) {
    const ordered = [...sections].sort((left, right) => left.from.localeCompare(right.from));
    const sessions = ordered
        .flatMap((section) => sessionsOfSection(section, ctx))
        .sort((left, right) => left.from.localeCompare(right.from));
    const ids = ordered.flatMap((section) => section.chatIds);
    const from = ctx.since !== undefined && ctx.since > day.from ? ctx.since : day.from;
    const to = ctx.until !== undefined && ctx.until < day.to ? ctx.until : day.to;
    const raw = ctx.rawChats.filter((row) => row.at >= from && row.at <= to);
    const rows = mergeChats([...resolveRows(ids, ctx), ...raw, ...extraChats]);
    return makePacket({
        level: 'day',
        key: day.key,
        date: day.date,
        from,
        to,
        title: day.title,
        text: day.text,
        sections: ordered.map((section) => ({
            key: section.key,
            from: section.from,
            to: section.to,
            title: section.title,
            text: section.text,
        })),
        sessions,
        rows,
        ctx,
    });
}
function packetFromNode(node, ctx) {
    if (node.level === 'session')
        return packetFromSession(node, ctx);
    if (node.level === 'section')
        return packetFromSection(node, ctx);
    const sections = node.childKeys
        .map((key) => ctx.index.node(key))
        .filter((child) => child !== undefined && child.level === 'section');
    return packetFromDay(node, sections, ctx);
}
function rawPacket(rows, ctx, from, to) {
    const chats = mergeChats(rows);
    const chatRows = {
        key: '',
        level: 'window',
        date: localDateKey(from),
        from,
        to,
        title: '未整理的原话',
        text: '',
        sections: [],
        sessions: [],
        chats: [],
        counts: { sessions: 0, chats: chats.length },
        coverage: chats.length === 0 ? 'partial' : selectQuotes(chats, ctx.query, ctx.maxQuotes, []).length >= Math.min(ctx.maxQuotes, chats.length) ? 'full' : 'partial',
        focus: chats[0]?.text ?? '未整理的原话',
        matchCount: ctx.query === '' ? 0 : chats.filter((chat) => matchesText(chat.text, needsOf(ctx.query))).length,
        pointers: [],
        maxChars: ctx.maxChars,
    };
    const selected = selectQuotes(chats, ctx.query, ctx.maxQuotes, []);
    const selectedIds = new Set(selected.map((chat) => chat.id));
    chatRows.chats = selected;
    chatRows.pointers = chats.filter((chat) => !selectedIds.has(chat.id)).map((chat) => chat.id).slice(0, 4);
    return chatRows;
}
function contextOf(input, rawChats) {
    const limit = Math.max(1, Math.min(12, input.limit ?? 8));
    return {
        index: input.index,
        ...(input.chat === undefined ? {} : { chat: input.chat }),
        ...(input.chatById === undefined ? {} : { chatById: input.chatById }),
        query: (input.query ?? '').trim(),
        ...(input.since === undefined ? {} : { since: input.since }),
        ...(input.until === undefined ? {} : { until: input.until }),
        maxQuotes: limit >= 5 ? 8 : 3,
        maxChars: limit >= 5 ? 2400 : 700,
        rawLimit: limit >= 5 ? 80 : 30,
        rawChats,
    };
}
export function packetOfNode(node, deps) {
    const ctx = contextOf({ ...deps, query: '', limit: 8 }, []);
    return packetFromNode(node, ctx);
}
export function buildSummaryPackets(input) {
    const query = (input.query ?? '').trim();
    const limit = Math.max(1, Math.min(12, input.limit ?? 8));
    const maxPackets = limit >= 5 ? MAX_PACKETS : 1;
    const rawLimit = limit >= 5 ? 80 : 30;
    const rawChats = readRawChats(input, input.since, input.until, rawLimit);
    const ctx = contextOf(input, rawChats);
    if (query === '') {
        const sections = input.index.search({
            query: '',
            ...(input.since === undefined ? {} : { since: input.since }),
            ...(input.until === undefined ? {} : { until: input.until }),
            level: 'section',
            limit: 12,
        });
        const dateOrder = (date) => (input.since === undefined || date >= localDateKey(input.since)) &&
            (input.until === undefined || date <= localDateKey(input.until)) ? 0 : 1;
        const dates = unique(sections.map((node) => node.date))
            .sort((left, right) => dateOrder(left) - dateOrder(right) || right.localeCompare(left))
            .slice(0, maxPackets);
        const packets = [];
        for (const date of dates) {
            const day = input.index.node(`day:${date}`);
            const sameDate = sections
                .filter((node) => node.date === date)
                .sort((left, right) => left.from.localeCompare(right.from));
            if (day !== undefined) {
                if (sameDate.length === 0)
                    continue;
                packets.push(packetFromDay(day, sameDate, ctx));
                continue;
            }
            const first = sameDate[0];
            const last = sameDate[sameDate.length - 1];
            if (first === undefined || last === undefined)
                continue;
            const synthetic = {
                key: first.key,
                id: first.id,
                level: 'day',
                date,
                from: first.from,
                to: last.to,
                title: first.title,
                text: first.text,
                keys: first.keys,
                cues: first.cues,
                topic: first.topic,
                eventIds: [],
                sessionIds: [],
                chatIds: [],
                childKeys: [],
                counts: { sessions: 0, chats: 0 },
            };
            packets.push(packetFromDay(synthetic, sameDate, ctx));
        }
        if (packets.length > 0)
            return packets;
        const newestSection = [...sections].sort((left, right) => right.from.localeCompare(left.from))[0];
        if (newestSection !== undefined)
            return [packetFromSection(newestSection, ctx)];
        if (rawChats.length === 0)
            return [];
        const from = input.since ?? rawChats[0]?.at ?? '';
        const to = input.until ?? rawChats[rawChats.length - 1]?.at ?? from;
        return [rawPacket(rawChats, ctx, from, to)];
    }
    const sections = input.index.search({
        query,
        ...(input.since === undefined ? {} : { since: input.since }),
        ...(input.until === undefined ? {} : { until: input.until }),
        level: 'section',
        limit: 12,
    });
    const sessions = input.index.search({
        query,
        ...(input.since === undefined ? {} : { since: input.since }),
        ...(input.until === undefined ? {} : { until: input.until }),
        level: 'session',
        limit: 12,
    });
    const parents = sessions
        .map((node) => input.index.sectionOf(node.key))
        .filter((node) => node !== undefined);
    const allSections = [...sections, ...parents]
        .filter((node) => inWindow(node.from, node.to, input.since, input.until))
        .filter((node, index, all) => all.findIndex((item) => item.key === node.key) === index)
        .sort((left, right) => (right.keyHit === true ? 2 : right.cueHit === true ? 1 : 0) -
        (left.keyHit === true ? 2 : left.cueHit === true ? 1 : 0) ||
        right.from.localeCompare(left.from));
    if (allSections.length > 0) {
        return allSections.slice(0, maxPackets).map((section) => packetFromSection(section, ctx));
    }
    const needles = needsOf(query);
    const searched = input.chat?.search?.(query, {
        ...(input.since === undefined ? {} : { since: input.since }),
        ...(input.until === undefined ? {} : { until: input.until }),
        limit: 20,
    }) ?? [];
    const fallback = rawChats.filter((row) => matchesText(row.text, needles));
    const hitRows = mergeChats(searched.length > 0 ? searched : fallback);
    if (hitRows.length === 0)
        return [];
    const groups = new Map();
    for (const row of hitRows) {
        const section = input.index.sectionAt(row.at);
        const key = section?.key ?? '';
        const group = groups.get(key);
        if (group === undefined)
            groups.set(key, { section, rows: [row] });
        else
            group.rows.push(row);
    }
    const packets = [];
    for (const group of groups.values()) {
        if (group.section !== undefined)
            packets.push(packetFromSection(group.section, ctx, group.rows));
    }
    if (packets.length > 0) {
        return packets.sort((left, right) => right.from.localeCompare(left.from)).slice(0, maxPackets);
    }
    const from = hitRows[0]?.at ?? input.since ?? '';
    const to = hitRows[hitRows.length - 1]?.at ?? input.until ?? from;
    return [rawPacket(hitRows, ctx, from, to)];
}
