import { localDateKey, localStamp } from '../core/time.js';
import { SESSION_SUMMARY_ID, SESSION_SUMMARY_KIND } from './session_summary.js';
import { planNeedles, planQuery } from './query_plan.js';
const MAX_SESSIONS = 500;
const MAX_DAYS = 31;
const MAX_NODES = 12;
function spanInWindow(from, to, since, until) {
    if (since !== undefined && to < since)
        return false;
    if (until !== undefined && from > until)
        return false;
    return true;
}
export function summaryQuery(text) {
    return text
        .replace(/\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}[日号]?/gu, ' ')
        .replace(/\d{1,2}月\d{1,2}[日号]?/gu, ' ')
        .replace(/[一二三四五六七八九十]{1,3}月[一二三四五六七八九十]{1,3}[日号]?/gu, ' ')
        .replace(/(?:上上|上|这|本|下)?(?:周|星期|礼拜)[一二三四五六日天\d]/gu, ' ')
        .replace(/\d{1,2}[日号]/gu, ' ')
        .replace(/今天|今日|昨天|昨日|前天|大前天|明天|本周|这周|上周|上上周|上个月|上个星期|上个礼拜/gu, ' ')
        .replace(/凌晨|清晨|早上|早晨|上午|中午|下午|傍晚|晚上|昨晚|今早|半夜|刚才|刚刚/gu, ' ')
        .replace(/那次|那天|上次|上回|之前|以前|最近|这阵子/gu, ' ')
        .replace(/做了(?:什么|啥|些什么)?|干了(?:什么|啥)?|发生(?:了|过)?(?:什么|啥)|出了什么事|在干嘛|都在忙(?:什么|啥)?|定了(?:什么|啥)|说定了(?:什么|啥)/gu, ' ')
        .replace(/聊过|聊天|聊的|聊了|聊|说过|说的|提过|提的|讲过|讲的|我们|你|我|什么|啥|哪些|那个|这段|那段|一下|记得|吗|呢/gu, ' ')
        .replace(/在哪|在哪儿|哪里|哪儿/gu, ' ')
        .replace(/\s+/gu, ' ')
        .trim();
}
function unique(values) {
    return [...new Set(values)];
}
function rankOf(node) {
    return node.keyHit === true ? 2 : node.cueHit === true ? 1 : 0;
}
function sectionKey(date, section) {
    return `section:${date}:${section.from}`;
}
function dayKey(date) {
    return `day:${date}`;
}
function sessionKey(from) {
    return `session:${from}`;
}
function sessionDate(entry) {
    return entry.dayIds?.[0] ?? localDateKey(entry.from);
}
function entryEventIds(entry) {
    return Array.isArray(entry.eventIds) ? entry.eventIds : [];
}
function entryChatIds(entry) {
    return Array.isArray(entry.chatIds) ? entry.chatIds : [];
}
function sessionsOfSection(section, sessions) {
    const ids = new Set(section.eventIds);
    return sessions.filter((session) => entryEventIds(session).some((id) => ids.has(id)));
}
function chatIdsOfSection(section, sessions) {
    const own = (section.chatIds ?? []).filter((id) => id.trim() !== '');
    if (own.length > 0)
        return unique(own);
    return unique(sessions.flatMap((session) => entryChatIds(session)));
}
function sectionNode(date, section, sessions) {
    const matched = sessionsOfSection(section, sessions);
    const sessionIds = matched.map((session) => session.id);
    const chatIds = chatIdsOfSection(section, matched);
    return {
        key: sectionKey(date, section),
        id: section.id,
        level: 'section',
        parentKey: dayKey(date),
        date,
        from: section.from,
        to: section.to,
        title: section.title,
        text: section.summary,
        keys: section.keys ?? [],
        cues: section.cues ?? [],
        topic: section.topic ?? section.title,
        eventIds: section.eventIds,
        sessionIds,
        chatIds,
        childKeys: matched.map((session) => sessionKey(session.from)),
        counts: { sessions: sessionIds.length, chats: chatIds.length },
    };
}
function dayNode(entry, sections) {
    const from = sections[0]?.from ?? entry.at;
    const to = sections[sections.length - 1]?.to ?? entry.at;
    return {
        key: dayKey(entry.date),
        id: entry.id,
        level: 'day',
        date: entry.date,
        from,
        to,
        title: entry.headline,
        text: entry.headline,
        keys: entry.keys ?? [],
        cues: entry.cues ?? [],
        topic: entry.topic ?? entry.headline,
        eventIds: unique(sections.flatMap((section) => section.eventIds)),
        sessionIds: unique(sections.flatMap((section) => section.sessionIds)),
        chatIds: unique(sections.flatMap((section) => section.chatIds)),
        childKeys: sections.map((section) => section.key),
        counts: {
            sessions: unique(sections.flatMap((section) => section.sessionIds)).length,
            chats: unique(sections.flatMap((section) => section.chatIds)).length,
        },
    };
}
function sessionNode(entry) {
    const eventIds = entryEventIds(entry);
    const chatIds = entryChatIds(entry);
    return {
        key: sessionKey(entry.from),
        id: entry.id,
        level: 'session',
        date: sessionDate(entry),
        from: entry.from,
        to: entry.to,
        title: entry.topic ?? (entry.text.slice(0, 40) || '一段会话'),
        text: entry.text,
        keys: entry.keys ?? [],
        cues: [],
        topic: entry.topic ?? entry.text.slice(0, 40),
        eventIds,
        sessionIds: [entry.id],
        chatIds,
        childKeys: [],
        counts: { sessions: 1, chats: chatIds.length },
    };
}
function daySections(entry, sessions) {
    return entry.sections
        .map((section) => sectionNode(entry.date, section, sessions))
        .sort((left, right) => left.from.localeCompare(right.from));
}
function clockOf(value) {
    return localStamp(value).slice(11);
}
export function summaryLine(node, now = Date.now()) {
    const child = node.chatIds.length === 0
        ? ''
        : `；可展开 ${node.chatIds.length} 条聊天：${node.chatIds.slice(0, 4).map((id) => `chat:${id}`).join(' ')}${node.chatIds.length > 4 ? ' …' : ''}`;
    const when = node.date === localDateKey(now) ? clockOf(node.from) : localStamp(node.from).slice(0, 16);
    return `[${node.level}] ${when}–${clockOf(node.to)} ${node.title}：${node.text}（${node.counts.sessions} 段会话 / ${node.counts.chats} 条聊天${child}）`;
}
function matches(text, needles) {
    const flat = text.toLowerCase();
    return needles.some((needle) => needle !== '' && flat.includes(needle.toLowerCase()));
}
function parseSectionKey(key) {
    if (!key.startsWith('section:'))
        return undefined;
    const rest = key.slice('section:'.length);
    const split = rest.indexOf(':');
    if (split < 0)
        return undefined;
    const date = rest.slice(0, split);
    const from = rest.slice(split + 1);
    if (!/^\d{4}-\d{2}-\d{2}$/u.test(date) || from === '')
        return undefined;
    return { date, from };
}
export function createSummaryIndex(deps) {
    const records = deps.records;
    const sessionsIn = (since, until) => {
        if (deps.session !== undefined) {
            const rows = deps.session.list(MAX_SESSIONS);
            return rows.filter((row) => row.id !== SESSION_SUMMARY_ID && spanInWindow(row.from, row.to, since, until));
        }
        if (records === undefined)
            return [];
        const rows = records.list(SESSION_SUMMARY_KIND, {
            limit: MAX_SESSIONS,
            ...(since === undefined ? {} : { since }),
            ...(until === undefined ? {} : { until }),
        });
        return rows.filter((row) => row.id !== SESSION_SUMMARY_ID);
    };
    const days = () => deps.day?.list(MAX_DAYS) ?? [];
    const sessionsForDay = (date, sessions) => sessions.filter((session) => sessionDate(session) === date || (session.dayIds ?? []).includes(date));
    const sectionNodesOfDay = (entry, sessions) => daySections(entry, sessionsForDay(entry.date, sessions));
    const node = (key) => {
        const sessions = sessionsIn();
        if (key.startsWith('session:')) {
            const from = key.slice('session:'.length);
            const found = sessions.find((entry) => entry.from === from);
            return found === undefined ? undefined : sessionNode(found);
        }
        if (key.startsWith('day:')) {
            const date = key.slice('day:'.length);
            const entry = deps.day?.get(date);
            return entry === undefined ? undefined : dayNode(entry, sectionNodesOfDay(entry, sessions));
        }
        const parsed = parseSectionKey(key);
        if (parsed === undefined)
            return undefined;
        const entry = deps.day?.get(parsed.date);
        if (entry === undefined)
            return undefined;
        const section = entry.sections.find((item) => item.from === parsed.from);
        return section === undefined ? undefined : sectionNode(parsed.date, section, sessionsForDay(parsed.date, sessions));
    };
    const sectionOf = (session) => {
        const key = session.startsWith('session:') ? session.slice('session:'.length) : session;
        const sessions = sessionsIn();
        for (const entry of days()) {
            const sections = sectionNodesOfDay(entry, sessions);
            const hit = sections.find((item) => item.sessionIds.includes(key) || item.childKeys.includes(`session:${key}`));
            if (hit !== undefined)
                return hit;
        }
        return undefined;
    };
    const sectionAt = (at) => {
        const entry = deps.day?.get(localDateKey(at));
        if (entry === undefined)
            return undefined;
        const sections = sectionNodesOfDay(entry, sessionsIn())
            .sort((left, right) => left.from.localeCompare(right.from));
        const inside = sections.find((item) => item.from <= at && at <= item.to);
        if (inside !== undefined)
            return inside;
        const before = sections.filter((item) => item.from <= at);
        return before[before.length - 1] ?? sections[0];
    };
    const sessionAt = (at) => {
        const date = localDateKey(at);
        const inside = sessionsIn()
            .filter((entry) => sessionDate(entry) === date && entry.from <= at && at <= entry.to)
            .sort((left, right) => right.from.localeCompare(left.from));
        return inside[0] === undefined ? undefined : sessionNode(inside[0]);
    };
    const search = (input) => {
        const query = (input.query ?? '').trim();
        const limit = Math.max(1, Math.min(MAX_NODES, input.limit ?? MAX_NODES));
        const sessions = sessionsIn(input.since, input.until);
        const plan = query === '' ? undefined : planNeedles(planQuery(query));
        const out = [];
        const keyHits = plan !== undefined && records !== undefined ? records.searchKeys(query, limit * 4) : [];
        const keySessions = new Set();
        const keyParts = new Map();
        for (const hit of keyHits) {
            if (hit.kind === 'session')
                keySessions.add(hit.id);
            if (hit.kind === 'day') {
                const parts = keyParts.get(hit.id) ?? new Set();
                parts.add(hit.part);
                keyParts.set(hit.id, parts);
            }
        }
        const cueHits = plan !== undefined && records !== undefined && typeof records.searchCues === 'function'
            ? records.searchCues(query, limit * 4)
            : [];
        const cueParts = new Map();
        for (const hit of cueHits) {
            if (hit.kind !== 'day' || hit.part.trim() === '')
                continue;
            const parts = cueParts.get(hit.id) ?? new Set();
            parts.add(hit.part);
            cueParts.set(hit.id, parts);
        }
        const seen = new Set();
        const pushSession = (node, keyHit = false) => {
            if (seen.has(node.key))
                return;
            seen.add(node.key);
            if (keyHit)
                node.keyHit = true;
            out.push(node);
        };
        if (plan !== undefined && records !== undefined) {
            for (const entry of sessions) {
                if (keySessions.has(entry.id))
                    pushSession(sessionNode(entry), true);
            }
            const rows = records.search(SESSION_SUMMARY_KIND, query, {
                limit,
                ...(input.since === undefined ? {} : { since: input.since }),
                ...(input.until === undefined ? {} : { until: input.until }),
            });
            for (const row of rows) {
                if (row.id === SESSION_SUMMARY_ID)
                    continue;
                const node = sessionNode(row);
                if (matches(`${node.title} ${node.text} ${node.keys.join(' ')}`, plan))
                    pushSession(node);
            }
        }
        else {
            for (const row of sessions) {
                const node = sessionNode(row);
                if (plan === undefined || matches(`${node.title} ${node.text} ${node.keys.join(' ')}`, plan))
                    pushSession(node);
            }
        }
        for (const entry of days()) {
            const dayIn = (input.since === undefined || entry.date >= localDateKey(input.since)) &&
                (input.until === undefined || entry.date <= localDateKey(input.until));
            if (!dayIn &&
                !entry.sections.some((section) => spanInWindow(section.from, section.to, input.since, input.until)))
                continue;
            const parts = keyParts.get(entry.id) ?? new Set();
            const dayHit = parts.has('day');
            const cuePartSet = cueParts.get(entry.id) ?? new Set();
            const sections = sectionNodesOfDay(entry, sessions)
                .filter((section) => spanInWindow(section.from, section.to, input.since, input.until))
                .filter((section) => !input.level || input.level === 'section' || input.level === 'day')
                .filter((section) => dayHit || parts.has(section.id) || cuePartSet.has(section.id) ||
                plan === undefined || matches(`${section.title} ${section.text} ${section.keys.join(' ')}`, plan));
            if (sections.length === 0)
                continue;
            if (input.level === 'session')
                continue;
            for (const section of sections) {
                if (dayHit || parts.has(section.id))
                    section.keyHit = true;
                else if (cuePartSet.has(section.id))
                    section.cueHit = true;
            }
            const day = dayNode(entry, sections);
            if (dayHit)
                day.keyHit = true;
            if (sections.some((section) => section.cueHit === true))
                day.cueHit = true;
            out.push(day);
            out.push(...sections);
        }
        const levels = input.level === undefined ? out : out.filter((node) => node.level === input.level);
        return levels
            .filter((node, index, all) => all.findIndex((item) => item.key === node.key) === index)
            .sort((left, right) => rankOf(right) - rankOf(left) ||
            right.from.localeCompare(left.from))
            .slice(0, limit);
    };
    return { search, node, sectionOf, sectionAt, sessionAt };
}
