import { OWNER_SCOPE } from '../core/scope.js';
import { matchExpression, tokenFields } from './db/text.js';
import { cuePartsOfDay } from './day_cues.js';
export const SUMMARY_KEYS_VERSION = 3;
const KEYS_VERSION_KEY = 'summary_keys_version';
const KEY_TEXT_MAX_CHARS = 300;
export const KEY_TEXT_LIMIT = 60;
const SUMMARY_KEYS_DDL = `
CREATE VIRTUAL TABLE IF NOT EXISTS summary_keys_fts USING fts5(
  kind UNINDEXED,
  id UNINDEXED,
  part UNINDEXED,
  at UNINDEXED,
  keys UNINDEXED,
  bg,
  ug,
  tokenize = 'unicode61',
  detail = none,
  columnsize = 0
)`;
const SUMMARY_CUES_DDL = `
CREATE VIRTUAL TABLE IF NOT EXISTS summary_cues_fts USING fts5(
  kind UNINDEXED,
  id UNINDEXED,
  part UNINDEXED,
  at UNINDEXED,
  cues UNINDEXED,
  bg,
  ug,
  tokenize = 'unicode61',
  detail = none,
  columnsize = 0
)`;
export function ensureSummaryKeysTable(db) {
    db.exec(SUMMARY_KEYS_DDL);
}
export function ensureSummaryCuesTable(db) {
    db.exec(SUMMARY_CUES_DDL);
}
export function summaryKeysOfTexts(texts, limit = KEY_TEXT_LIMIT) {
    const picked = [];
    const seen = new Set();
    for (const raw of texts) {
        const text = raw.replace(/\s+/gu, ' ').trim();
        if (text === '')
            continue;
        const clipped = text.length > KEY_TEXT_MAX_CHARS ? text.slice(0, KEY_TEXT_MAX_CHARS) : text;
        if (seen.has(clipped))
            continue;
        seen.add(clipped);
        picked.push(clipped);
        if (picked.length >= limit)
            break;
    }
    return picked;
}
function uniqueIds(values) {
    return [...new Set(values.map((value) => (value ?? '').trim()).filter((value) => value !== ''))];
}
function spokenInWindow(records, from, to, limit) {
    const rows = records.list('chat', {
        scope: OWNER_SCOPE,
        since: from,
        until: to,
        oldest: true,
        limit: Math.max(limit, KEY_TEXT_LIMIT),
    });
    return rows
        .filter((row) => row.role === 'user' && typeof row.text === 'string' && row.text.trim() !== '')
        .map((row) => row.text ?? '');
}
function chatIdsOfEvents(records, eventIds) {
    const out = [];
    for (const eventId of uniqueIds(eventIds)) {
        const event = records.get('event', eventId);
        out.push(...(event?.chatIds ?? []));
    }
    return uniqueIds(out);
}
function spokenOfIds(records, source, limit) {
    const ids = uniqueIds([...(source.chatIds ?? []), ...chatIdsOfEvents(records, source.eventIds ?? [])]);
    const spoken = [];
    for (const id of ids) {
        const chat = records.get('chat', id);
        if (chat?.role === 'user' && typeof chat.text === 'string' && chat.text.trim() !== '')
            spoken.push(chat.text);
        if (spoken.length >= limit)
            break;
    }
    return spoken;
}
export function summaryKeysOfRecord(records, source, limit = KEY_TEXT_LIMIT) {
    const spoken = source.from !== undefined && source.to !== undefined
        ? spokenInWindow(records, source.from, source.to, limit)
        : spokenOfIds(records, source, limit);
    const keys = summaryKeysOfTexts(spoken, limit);
    if (keys.length > 0)
        return keys;
    return summaryKeysOfTexts(source.fallback ?? [], limit);
}
export function writeSummaryKeys(db, input) {
    db.prepare('DELETE FROM summary_keys_fts WHERE kind = ? AND id = ?').run(input.kind, input.id);
    const parts = input.parts === undefined || input.parts.length === 0
        ? [{ part: '', keys: input.keys }]
        : input.parts;
    const insert = db.prepare('INSERT INTO summary_keys_fts (kind, id, part, at, keys, bg, ug) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const part of parts) {
        const keys = [...new Set(part.keys.map((key) => key.trim()).filter((key) => key !== ''))];
        if (keys.length === 0)
            continue;
        const { bg, ug } = tokenFields(keys.join(' '));
        insert.run(input.kind, input.id, part.part, input.at, keys.join('\n'), bg, ug);
    }
}
export function deleteSummaryKeys(db, kind, id) {
    db.prepare('DELETE FROM summary_keys_fts WHERE kind = ? AND id = ?').run(kind, id);
}
export function deleteSummaryKeysOfKind(db, kind) {
    db.prepare('DELETE FROM summary_keys_fts WHERE kind = ?').run(kind);
}
export function writeSummaryCues(db, input) {
    db.prepare('DELETE FROM summary_cues_fts WHERE kind = ? AND id = ?').run(input.kind, input.id);
    const insert = db.prepare('INSERT INTO summary_cues_fts (kind, id, part, at, cues, bg, ug) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const part of input.parts) {
        const cues = [...new Set(part.cues.map((cue) => cue.trim()).filter((cue) => cue !== ''))];
        if (cues.length === 0)
            continue;
        const { bg, ug } = tokenFields(cues.join(' '));
        insert.run(input.kind, input.id, part.part, input.at, cues.join('\n'), bg, ug);
    }
}
export function deleteSummaryCues(db, kind, id) {
    db.prepare('DELETE FROM summary_cues_fts WHERE kind = ? AND id = ?').run(kind, id);
}
export function deleteSummaryCuesOfKind(db, kind) {
    db.prepare('DELETE FROM summary_cues_fts WHERE kind = ?').run(kind);
}
export function searchSummaryCues(db, query, limit = 12) {
    const expression = matchExpression(query);
    if (expression === undefined)
        return [];
    const statement = db.prepare(`SELECT kind, id, part, cues, bm25(summary_cues_fts) AS score
     FROM summary_cues_fts WHERE summary_cues_fts MATCH ?
     ORDER BY score ASC LIMIT ?`);
    let rows = statement.all(expression.strict, Math.max(1, limit));
    if (rows.length === 0)
        rows = statement.all(expression.loose, Math.max(1, limit));
    return rows.map((row) => ({
        kind: String(row['kind'] ?? ''),
        id: String(row['id'] ?? ''),
        part: String(row['part'] ?? ''),
        cues: String(row['cues'] ?? '').split('\n').filter((cue) => cue !== ''),
        score: Number(row['score'] ?? 0),
    }));
}
export function searchSummaryKeys(db, query, limit = 12) {
    const expression = matchExpression(query);
    if (expression === undefined)
        return [];
    const statement = db.prepare(`SELECT kind, id, part, keys, bm25(summary_keys_fts) AS score
     FROM summary_keys_fts WHERE summary_keys_fts MATCH ?
     ORDER BY score ASC LIMIT ?`);
    let rows = statement.all(expression.strict, Math.max(1, limit));
    if (rows.length === 0)
        rows = statement.all(expression.loose, Math.max(1, limit));
    return rows.map((row) => ({
        kind: String(row['kind'] ?? ''),
        id: String(row['id'] ?? ''),
        part: String(row['part'] ?? ''),
        keys: String(row['keys'] ?? '').split('\n').filter((key) => key !== ''),
        score: Number(row['score'] ?? 0),
    }));
}
export function rebuildSummaryKeys(records) {
    const rows = records.query(`SELECT at, body FROM records WHERE kind = 'chat' AND scope = ? ORDER BY at`, [OWNER_SCOPE]);
    const spoken = [];
    for (const row of rows) {
        try {
            const parsed = JSON.parse(row.body);
            if (parsed.role === 'user' && typeof parsed.text === 'string' && parsed.text.trim() !== '') {
                spoken.push({ at: row.at, text: parsed.text });
            }
        }
        catch {
        }
    }
    const inWindow = (from, to, limit) => spoken.filter((row) => row.at >= from && row.at <= to).slice(0, limit).map((row) => row.text);
    const ofDay = (date, limit) => inWindow(`${date}T00:00:00.000Z`, `${date}T23:59:59.999Z`, limit);
    const inputs = [];
    for (const entry of records.list('session', { scope: OWNER_SCOPE, all: true })) {
        const keys = entry.from !== undefined && entry.to !== undefined
            ? summaryKeysOfTexts(inWindow(entry.from, entry.to, KEY_TEXT_LIMIT), KEY_TEXT_LIMIT)
            : summaryKeysOfRecord(records, {
                chatIds: entry.chatIds,
                eventIds: entry.eventIds,
                fallback: [entry.text ?? ''],
            });
        const body = { ...entry, keys, topic: entry.topic ?? (entry.text ?? '').slice(0, 24) };
        inputs.push({
            kind: 'session',
            id: entry.id,
            at: entry.at,
            body,
            text: entry.text ?? '',
            scope: OWNER_SCOPE,
            keys,
            cueParts: [],
            skipLayers: true,
            skipBodyFts: true,
        });
    }
    for (const entry of records.list('day', { scope: OWNER_SCOPE, all: true })) {
        const sections = (entry.sections ?? []).map((section) => ({
            ...section,
            keys: section.from !== undefined && section.to !== undefined
                ? summaryKeysOfTexts(inWindow(section.from, section.to, KEY_TEXT_LIMIT), KEY_TEXT_LIMIT)
                : summaryKeysOfRecord(records, {
                    chatIds: section.chatIds,
                    eventIds: section.eventIds,
                    fallback: [section.title, section.summary],
                }),
            topic: section.topic ?? section.title,
        }));
        const keys = [...new Set(sections.flatMap((section) => section.keys))];
        const body = { ...entry, sections, keys, topic: entry.topic ?? entry.headline ?? '这一天' };
        const text = [body.headline ?? '', ...sections.map((section) => `${section.title}\n${section.summary}`)].join('\n');
        inputs.push({
            kind: 'day',
            id: entry.id,
            at: entry.at,
            body,
            text,
            scope: OWNER_SCOPE,
            keys,
            keyParts: [{ part: 'day', keys }, ...sections.map((section) => ({ part: section.id, keys: section.keys }))],
            cueParts: cuePartsOfDay(body),
            skipLayers: true,
            skipBodyFts: true,
        });
    }
    for (const entry of records.list('diary', { scope: OWNER_SCOPE, all: true })) {
        const spoken = ofDay(entry.date, KEY_TEXT_LIMIT);
        const keys = spoken.length > 0
            ? summaryKeysOfTexts(spoken, KEY_TEXT_LIMIT)
            : summaryKeysOfRecord(records, {
                chatIds: entry.trace?.chatIds,
                eventIds: entry.trace?.eventIds,
                fallback: [entry.title ?? '', (entry.text ?? '').slice(0, 300)],
            });
        const body = { ...entry, keys, topic: entry.topic ?? entry.title ?? '今天的日记' };
        inputs.push({
            kind: 'diary',
            id: entry.id,
            at: entry.at,
            body,
            text: `${body.title ?? ''}\n${body.text ?? ''}`,
            scope: OWNER_SCOPE,
            keys,
            cueParts: [],
            skipLayers: true,
            skipBodyFts: true,
        });
    }
    if (inputs.length > 0)
        records.putMany(inputs);
    return inputs.length;
}
function keysVersionOf(records) {
    const row = records.query('SELECT value FROM meta WHERE key = ?', [KEYS_VERSION_KEY])[0];
    const value = Number(row?.value ?? 0);
    return Number.isFinite(value) ? value : 0;
}
function markKeysVersion(records) {
    records.query(`INSERT INTO meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`, [KEYS_VERSION_KEY, String(SUMMARY_KEYS_VERSION)]);
}
export function ensureSummaryKeys(records) {
    if (keysVersionOf(records) === SUMMARY_KEYS_VERSION)
        return 0;
    const count = rebuildSummaryKeys(records);
    markKeysVersion(records);
    return count;
}
