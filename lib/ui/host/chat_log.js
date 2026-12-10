import { parseStoredAttachments } from '../../core/attachment.js';
import { OWNER_SCOPE } from '../../core/scope.js';
import { chatKey } from '../../memory/vector/keys.js';
import { lastUserSpokeAt, userSpokeAfter } from './chat_role_query.js';
const KIND = 'chat';
const MAX_TEXT = 4000;
const MAX_PAGE = 1000;
function parseEntry(raw) {
    if (typeof raw !== 'string')
        return undefined;
    try {
        const parsed = JSON.parse(raw);
        if (typeof parsed.at !== 'string' || typeof parsed.text !== 'string')
            return undefined;
        if (parsed.role !== 'user' && parsed.role !== 'persona')
            return undefined;
        const attachments = parseStoredAttachments(parsed.attachments);
        const targets = Array.isArray(parsed.targets)
            ? parsed.targets.filter((one) => typeof one === 'string' && one.trim() !== '').map((one) => one.trim().slice(0, 32)).slice(0, 8)
            : [];
        return {
            id: typeof parsed.id === 'string' ? parsed.id : '',
            at: parsed.at,
            role: parsed.role,
            text: parsed.text,
            ...(attachments.length > 0 ? { attachments } : {}),
            ...(typeof parsed.why === 'string' && parsed.why !== '' ? { why: parsed.why } : {}),
            ...(parsed.src === 'wake' ? { src: 'wake' } : {}),
            ...(typeof parsed.source === 'string' && parsed.source !== '' ? { source: parsed.source.slice(0, 32) } : {}),
            ...(targets.length === 0 ? {} : { targets }),
            ...(typeof parsed.unsent === 'string' && parsed.unsent.trim() !== '' ? { unsent: parsed.unsent.trim().replace(/\s+/g, ' ').slice(0, 60) } : {}),
        };
    }
    catch {
        return undefined;
    }
}
export function createChatLog(db, options = {}) {
    const now = options.now ?? (() => new Date());
    const scope = options.scope ?? OWNER_SCOPE;
    if (db === undefined) {
        return {
            append: () => undefined,
            page: () => ({ messages: [], hasMore: false }),
            all: () => [],
            recent: () => [],
            range: () => [],
            search: () => [],
            around: () => [],
            byId: () => undefined,
            byKeys: () => [],
            hasUserAfter: () => false,
            lastUserAt: () => undefined,
            firstAt: () => undefined,
            hasContent: () => false,
            sinceRid: () => [],
            maxRid: () => 0,
            writeFailures: () => 0,
        };
    }
    let counter = 0;
    let writeFailures = 0;
    const afterFrom = (after, size) => {
        const anchorRow = db.query('SELECT at, rid FROM records WHERE kind = ? AND scope = ? AND id = ?', [KIND, scope, after])[0];
        if (anchorRow === undefined)
            return { messages: [], hasMore: false };
        const rows = db.query(`SELECT body FROM records WHERE kind = ? AND scope = ?
       AND (at > ? OR (at = ? AND rid > ?))
       ORDER BY at ASC, rid ASC LIMIT ?`, [KIND, scope, anchorRow.at, anchorRow.at, anchorRow.rid, size]);
        const entries = [];
        for (const row of rows) {
            const entry = parseEntry(row.body);
            if (entry !== undefined)
                entries.push(entry);
        }
        return { messages: entries, hasMore: false };
    };
    const pageFrom = (before, size) => {
        if (before === undefined || before === '') {
            const rows = db.list(KIND, { limit: size, scope });
            return {
                messages: rows.reverse(),
                hasMore: db.count(KIND, scope) > rows.length,
            };
        }
        const anchorRow = db.query('SELECT at, rid FROM records WHERE kind = ? AND scope = ? AND id = ?', [KIND, scope, before])[0];
        if (anchorRow === undefined) {
            const rows = db.list(KIND, { limit: size, scope });
            return { messages: rows.reverse(), hasMore: db.count(KIND, scope) > rows.length };
        }
        const rows = db.query(`SELECT body FROM records WHERE kind = ? AND scope = ?
       AND (at < ? OR (at = ? AND rid < ?))
       ORDER BY at DESC, rid DESC LIMIT ?`, [KIND, scope, anchorRow.at, anchorRow.at, anchorRow.rid, size + 1]);
        const entries = [];
        for (const row of rows) {
            const entry = parseEntry(row.body);
            if (entry !== undefined)
                entries.push(entry);
        }
        const hasMore = entries.length > size;
        return { messages: entries.slice(0, size).reverse(), hasMore };
    };
    return {
        append(role, text, why, attachments, src, source, targets, unsent) {
            const clean = String(text ?? '').slice(0, MAX_TEXT);
            const kept = parseStoredAttachments(attachments);
            if (clean.trim() === '' && kept.length === 0)
                return undefined;
            counter += 1;
            const cleanWhy = typeof why === 'string' ? why.trim().slice(0, 160) : '';
            const cleanTargets = Array.isArray(targets)
                ? targets.filter((one) => typeof one === 'string' && one.trim() !== '').map((one) => one.trim().slice(0, 32)).slice(0, 8)
                : [];
            const cleanUnsent = typeof unsent === 'string' ? unsent.trim().replace(/\s+/g, ' ').slice(0, 60) : '';
            const entry = {
                id: `${scope}-${Date.now().toString(36)}-${counter.toString(36)}`,
                at: now().toISOString(),
                role,
                text: clean,
                ...(kept.length === 0 ? {} : { attachments: kept }),
                ...(cleanWhy === '' ? {} : { why: cleanWhy }),
                ...(src === 'wake' ? { src } : {}),
                ...(typeof source === 'string' && source.trim() !== '' ? { source: source.trim().slice(0, 32) } : {}),
                ...(cleanTargets.length === 0 ? {} : { targets: cleanTargets }),
                ...(cleanUnsent === '' ? {} : { unsent: cleanUnsent }),
            };
            try {
                db.put({ kind: KIND, id: entry.id, at: entry.at, body: entry, scope });
            }
            catch {
                writeFailures += 1;
                return entry;
            }
            try {
                options.onAppend?.(entry);
            }
            catch {
            }
            return entry;
        },
        page({ before, after, limit }) {
            const size = Math.max(1, Math.min(MAX_PAGE, Math.round(limit)));
            if (after !== undefined && after !== '')
                return afterFrom(after, size);
            return pageFrom(before, size);
        },
        all() {
            return db.list(KIND, { all: true, oldest: true, scope });
        },
        recent(limit) {
            const size = Math.max(1, Math.min(500, Math.round(limit)));
            return db.list(KIND, { limit: size, scope }).reverse();
        },
        range(since, until, limit) {
            const size = Math.max(1, Math.min(500, Math.round(limit ?? 200)));
            try {
                return db.list(KIND, {
                    limit: size,
                    scope,
                    ...(since === undefined ? {} : { since }),
                    ...(until === undefined ? {} : { until }),
                }).reverse();
            }
            catch {
                return [];
            }
        },
        search(query, searchOptions = {}) {
            try {
                return db.search(KIND, query, { ...searchOptions, scope });
            }
            catch {
                return [];
            }
        },
        around(anchor, before, after) {
            const solo = () => [{ ...anchor, id: anchor.id ?? '' }];
            const id = anchor.id ?? '';
            if (id === '')
                return solo();
            const found = db.query('SELECT at, rid FROM records WHERE kind = ? AND scope = ? AND id = ?', [KIND, scope, id])[0];
            if (found === undefined)
                return solo();
            const parseRows = (rows) => {
                const out = [];
                for (const row of rows) {
                    const entry = parseEntry(row.body);
                    if (entry !== undefined)
                        out.push(entry);
                }
                return out;
            };
            const head = parseRows(db.query(`SELECT body FROM records WHERE kind = ? AND scope = ?
           AND (at < ? OR (at = ? AND rid < ?))
           ORDER BY at DESC, rid DESC LIMIT ?`, [KIND, scope, found.at, found.at, found.rid, Math.max(0, before)])).reverse();
            const middle = parseRows(db.query('SELECT body FROM records WHERE kind = ? AND scope = ? AND rid = ?', [KIND, scope, found.rid]));
            const tail = parseRows(db.query(`SELECT body FROM records WHERE kind = ? AND scope = ?
           AND (at > ? OR (at = ? AND rid > ?))
           ORDER BY at ASC, rid ASC LIMIT ?`, [KIND, scope, found.at, found.at, found.rid, Math.max(0, after)]));
            const rows = [...head, ...middle, ...tail];
            return rows.length === 0 ? solo() : rows;
        },
        byId(id) {
            const trimmed = id.trim();
            if (trimmed === '')
                return undefined;
            const row = db.query('SELECT body FROM records WHERE kind = ? AND scope = ? AND id = ? LIMIT 1', [KIND, scope, trimmed])[0];
            return row === undefined ? undefined : parseEntry(row.body);
        },
        byKeys(keys) {
            const wanted = new Set();
            const ats = [];
            for (const key of keys) {
                const parsed = splitChatKey(key);
                if (parsed === undefined)
                    continue;
                wanted.add(key);
                ats.push(parsed.at);
            }
            if (wanted.size === 0)
                return [];
            const uniq = [...new Set(ats)];
            const marks = uniq.map(() => '?').join(',');
            const rows = db.query(`SELECT body FROM records WHERE kind = ? AND scope = ? AND at IN (${marks})
         ORDER BY at ASC, rid ASC`, [KIND, scope, ...uniq]);
            const out = [];
            for (const row of rows) {
                const entry = parseEntry(row.body);
                if (entry === undefined)
                    continue;
                if (!wanted.has(chatKey(entry.at, entry.role, entry.text)))
                    continue;
                out.push(entry);
            }
            return out;
        },
        hasUserAfter(at) {
            return userSpokeAfter(db, KIND, scope, at);
        },
        firstAt() {
            return db.list(KIND, { limit: 1, oldest: true, scope })[0]?.at;
        },
        lastUserAt(before) {
            return lastUserSpokeAt(db, KIND, scope, before);
        },
        writeFailures() {
            return writeFailures;
        },
        hasContent() {
            return db.query('SELECT 1 AS one FROM records WHERE kind = ? AND scope = ? LIMIT 1', [KIND, scope]).length > 0;
        },
        sinceRid(rid, limit = 1000) {
            const size = Math.max(1, Math.min(1000, Math.round(limit)));
            const rows = db.query(`SELECT rid, body FROM records WHERE kind = ? AND scope = ? AND rid > ?
         ORDER BY rid ASC LIMIT ?`, [KIND, scope, rid, size]);
            const out = [];
            for (const row of rows) {
                const entry = parseEntry(row.body);
                if (entry !== undefined)
                    out.push({ rid: Number(row.rid) || 0, entry });
            }
            return out;
        },
        maxRid() {
            const rows = db.query('SELECT max(rid) AS rid FROM records WHERE kind = ? AND scope = ?', [KIND, scope]);
            const value = rows[0]?.rid;
            return typeof value === 'number' ? value : 0;
        },
    };
}
function splitChatKey(key) {
    if (!key.startsWith('c:'))
        return undefined;
    const rest = key.slice(2);
    const last = rest.lastIndexOf(':');
    const prev = rest.lastIndexOf(':', last - 1);
    if (prev <= 0 || last <= prev)
        return undefined;
    const at = rest.slice(0, prev);
    if (at === '')
        return undefined;
    return { at, role: rest.slice(prev + 1, last) };
}
