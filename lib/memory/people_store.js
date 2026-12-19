import { createCard } from './people.js';
import { auditViewsOf } from './people_audit_view.js';
function text(value) {
    return typeof value === 'string' ? value : '';
}
function parseQuotes(value) {
    if (typeof value !== 'string' || value.trim() === '')
        return undefined;
    try {
        const raw = JSON.parse(value);
        if (!Array.isArray(raw))
            return undefined;
        const out = [];
        for (const item of raw) {
            if (typeof item !== 'object' || item === null)
                continue;
            const row = item;
            const chatId = text(row['chatId']).trim();
            const quote = text(row['quote']).trim();
            const at = text(row['at']).trim();
            if (chatId === '' || quote === '' || at === '')
                continue;
            out.push({ chatId, quote, at });
        }
        return out.length === 0 ? undefined : out;
    }
    catch {
        return undefined;
    }
}
function numeric(value, fallback = 0) {
    if (typeof value === 'number' && Number.isFinite(value))
        return value;
    if (typeof value === 'bigint')
        return Number(value);
    return fallback;
}
function clamp01(value) {
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}
const STAGES = ['陌生', '认识', '熟', '亲近', '僵'];
function stageOf(value, fallback) {
    return typeof value === 'string' && STAGES.includes(value)
        ? value
        : fallback;
}
function emptyStore() {
    return {
        load: () => undefined,
        loadAll: () => [],
        save: () => { },
        remove: () => false,
        targetsOf: () => [],
        sourcesOf: () => [],
        count: () => 0,
        verify: () => [],
    };
}
export function createPeopleStore(handle, options = {}) {
    if (handle === undefined)
        return emptyStore();
    const conn = () => handle.db;
    const now = options.now ?? (() => new Date());
    const sourcesOf = (kind, id) => {
        const rows = conn()
            .prepare('SELECT event_id FROM person_sources WHERE target_kind = ? AND target_id = ? ORDER BY event_id')
            .all(kind, id);
        return rows.map((row) => text(row['event_id'])).filter((value) => value !== '');
    };
    const load = (who) => {
        const person = conn().prepare('SELECT who, owner, name, role, gender FROM persons WHERE who = ?').get(who);
        if (person === undefined)
            return undefined;
        const relationRow = conn()
            .prepare('SELECT familiarity, closeness, trust, tension, stage, why, at FROM relations WHERE who = ?')
            .get(who);
        const relation = relationRow === undefined
            ? {}
            : {
                familiarity: clamp01(numeric(relationRow['familiarity'])),
                closeness: clamp01(numeric(relationRow['closeness'])),
                trust: clamp01(numeric(relationRow['trust'])),
                tension: clamp01(numeric(relationRow['tension'])),
                stage: stageOf(relationRow['stage'], '陌生'),
                why: text(relationRow['why']),
                at: text(relationRow['at']),
            };
        const impressionRows = conn()
            .prepare(`SELECT id, kind, text, why, weight, hits, first_at, last_at, closed_at, superseded_by, forgotten_at, due_at, reminded_at, remind_count, last_remind_at, quotes
         FROM impressions WHERE who = ? ORDER BY first_at, id`)
            .all(who);
        const impressions = [];
        const closedAt = new Map();
        const auditById = auditViewsOf(conn(), who);
        for (const row of impressionRows) {
            const id = text(row['id']);
            if (id === '')
                continue;
            const closed = text(row['closed_at']);
            const supersededBy = text(row['superseded_by']);
            const forgottenAt = text(row['forgotten_at']);
            const dueAt = text(row['due_at']);
            const remindedAt = text(row['reminded_at']);
            const lastRemindAt = text(row['last_remind_at']);
            const quotes = parseQuotes(row['quotes']);
            impressions.push({
                id,
                kind: text(row['kind']),
                text: text(row['text']),
                why: text(row['why']),
                basedOn: sourcesOf('impression', id),
                weight: numeric(row['weight'], 3),
                hits: numeric(row['hits'], 1),
                firstAt: text(row['first_at']),
                lastAt: text(row['last_at']),
                ...(closed === '' ? {} : { closed: true }),
                ...(supersededBy === '' ? {} : { supersededBy }),
                ...(forgottenAt === '' ? {} : { forgottenAt }),
                ...(dueAt === '' ? {} : { dueAt }),
                ...(remindedAt === '' ? {} : { remindedAt }),
                ...(numeric(row['remind_count']) === 0 ? {} : { remindCount: numeric(row['remind_count']) }),
                ...(lastRemindAt === '' ? {} : { lastRemindAt }),
                ...(quotes === undefined ? {} : { quotes }),
                ...(auditById.has(id) ? { audit: auditById.get(id) } : {}),
            });
            if (closed !== '')
                closedAt.set(id, closed);
        }
        const termRows = conn()
            .prepare(`SELECT id, text, why, hits, first_at, last_at, superseded_by, superseded_at, side
         FROM terms WHERE who = ? ORDER BY first_at, id`)
            .all(who);
        const terms = [];
        const selfTerms = [];
        const selfRefs = [];
        for (const row of termRows) {
            const id = text(row['id']);
            if (id === '')
                continue;
            const supersededBy = text(row['superseded_by']);
            const supersededAt = text(row['superseded_at']);
            const side = text(row['side']) === 'selfref' ? 'selfref' : text(row['side']) === 'self' ? 'self' : 'owner';
            const entry = {
                id,
                text: text(row['text']),
                side,
                why: text(row['why']),
                basedOn: sourcesOf('term', id),
                hits: numeric(row['hits'], 1),
                firstAt: text(row['first_at']),
                lastAt: text(row['last_at']),
                ...(supersededBy === '' ? {} : { supersededBy }),
                ...(supersededAt === '' ? {} : { supersededAt }),
            };
            if (side === 'self')
                selfTerms.push(entry);
            else
                (side === 'selfref' ? selfRefs : terms).push(entry);
        }
        const card = createCard({
            who,
            owner: numeric(person['owner']) === 1,
            name: text(person['name']),
            role: text(person['role']),
            gender: person['gender'],
            relation,
            impressions,
            terms,
            selfTerms, selfRefs,
        });
        void closedAt;
        return card;
    };
    const remove = (who) => {
        const target = who.trim();
        if (target === '')
            return false;
        if (conn().prepare('SELECT 1 FROM persons WHERE who = ?').get(target) === undefined)
            return false;
        handle.transact(() => {
            conn()
                .prepare(`DELETE FROM person_sources
           WHERE (target_kind = 'impression' AND target_id IN (SELECT id FROM impressions WHERE who = ?))
              OR (target_kind = 'term' AND target_id IN (SELECT id FROM terms WHERE who = ?))`)
                .run(target, target);
            conn().prepare('DELETE FROM persons WHERE who = ?').run(target);
        });
        return true;
    };
    const save = (card) => {
        const at = now().toISOString();
        handle.transact(() => {
            conn().prepare(`INSERT INTO persons (who, owner, name, role, gender, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(who) DO UPDATE SET
           owner = excluded.owner, name = excluded.name, role = excluded.role,
           gender = excluded.gender, updated_at = excluded.updated_at`).run(card.who, card.owner ? 1 : 0, card.name, card.role, card.gender, at, at);
            conn().prepare(`INSERT INTO relations (who, familiarity, closeness, trust, tension, stage, why, at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(who) DO UPDATE SET
           familiarity = excluded.familiarity, closeness = excluded.closeness,
           trust = excluded.trust, tension = excluded.tension,
           stage = excluded.stage, why = excluded.why, at = excluded.at`).run(card.who, clamp01(card.relation.familiarity), clamp01(card.relation.closeness), clamp01(card.relation.trust), clamp01(card.relation.tension), card.relation.stage, card.relation.why, card.relation.at);
            writeImpressions(card.who, card.impressions);
            writeTerms(card.who, card.terms, 'owner');
            writeTerms(card.who, card.selfTerms, 'self');
            writeTerms(card.who, card.selfRefs, 'selfref');
        });
    };
    const writeImpressions = (who, list) => {
        const writable = list.filter((item) => item.kind !== 'fact');
        const keep = new Set(writable.map((item) => item.id).filter((id) => id !== ''));
        const existing = conn().prepare('SELECT id, kind FROM impressions WHERE who = ?').all(who);
        for (const row of existing) {
            const id = text(row['id']);
            if (id === '' || keep.has(id) || text(row['kind']) === 'fact')
                continue;
            conn().prepare('DELETE FROM person_sources WHERE target_kind = ? AND target_id = ?').run('impression', id);
            conn().prepare('DELETE FROM impressions WHERE id = ?').run(id);
        }
        const upsert = conn().prepare(`INSERT INTO impressions
         (id, who, kind, text, why, weight, hits, first_at, last_at, closed_at, superseded_by, forgotten_at, due_at, reminded_at, remind_count, last_remind_at, quotes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         who = excluded.who, kind = excluded.kind, text = excluded.text, why = excluded.why,
         weight = excluded.weight, hits = excluded.hits,
         first_at = excluded.first_at, last_at = excluded.last_at,
         closed_at = excluded.closed_at, superseded_by = NULL, forgotten_at = excluded.forgotten_at,
         due_at = excluded.due_at, reminded_at = excluded.reminded_at,
         remind_count = excluded.remind_count, last_remind_at = excluded.last_remind_at,
         quotes = excluded.quotes`);
        for (const item of writable) {
            if (item.id === '')
                continue;
            upsert.run(item.id, who, item.kind, item.text, item.why, item.weight, item.hits, item.firstAt, item.lastAt, item.closed === true ? item.lastAt || now().toISOString() : null, item.forgottenAt ?? null, item.dueAt ?? null, item.remindedAt ?? null, item.remindCount ?? 0, item.lastRemindAt ?? null, item.quotes === undefined ? null : JSON.stringify(item.quotes));
            writeSources('impression', item.id, item.basedOn);
        }
        const link = conn().prepare('UPDATE impressions SET superseded_by = ? WHERE id = ?');
        for (const item of writable) {
            if (item.id === '' || item.supersededBy === undefined)
                continue;
            link.run(item.supersededBy, item.id);
        }
    };
    const writeTerms = (who, list, side) => {
        const keep = new Set(list.map((item) => item.id).filter((id) => id !== ''));
        const existing = conn().prepare('SELECT id FROM terms WHERE who = ? AND side = ?').all(who, side);
        for (const row of existing) {
            const id = text(row['id']);
            if (id === '' || keep.has(id))
                continue;
            conn().prepare('DELETE FROM person_sources WHERE target_kind = ? AND target_id = ?').run('term', id);
            conn().prepare('DELETE FROM terms WHERE id = ?').run(id);
        }
        const upsert = conn().prepare(`INSERT INTO terms (id, who, text, why, hits, first_at, last_at, superseded_by, superseded_at, side)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)
       ON CONFLICT(id) DO UPDATE SET
         who = excluded.who, text = excluded.text, why = excluded.why,
         hits = excluded.hits, first_at = excluded.first_at,
         last_at = excluded.last_at, superseded_by = NULL, superseded_at = NULL,
         side = excluded.side`);
        for (const item of list) {
            if (item.id === '')
                continue;
            upsert.run(item.id, who, item.text, item.why, item.hits, item.firstAt, item.lastAt, side);
            writeSources('term', item.id, item.basedOn);
        }
        const link = conn().prepare('UPDATE terms SET superseded_by = ?, superseded_at = ? WHERE id = ?');
        for (const item of list) {
            if (item.id === '' || item.supersededBy === undefined)
                continue;
            link.run(item.supersededBy, item.supersededAt ?? '', item.id);
        }
    };
    const writeSources = (kind, id, eventIds) => {
        conn().prepare('DELETE FROM person_sources WHERE target_kind = ? AND target_id = ?').run(kind, id);
        const insert = conn().prepare('INSERT OR IGNORE INTO person_sources (target_kind, target_id, event_id) VALUES (?, ?, ?)');
        for (const eventId of eventIds) {
            if (eventId === '')
                continue;
            insert.run(kind, id, eventId);
        }
    };
    return {
        load,
        loadAll() {
            const rows = conn().prepare('SELECT who FROM persons ORDER BY who').all();
            const cards = [];
            for (const row of rows) {
                const card = load(text(row['who']));
                if (card !== undefined)
                    cards.push(card);
            }
            return cards;
        },
        save,
        remove,
        targetsOf(eventId) {
            const rows = conn()
                .prepare('SELECT target_kind, target_id FROM person_sources WHERE event_id = ? ORDER BY target_kind, target_id')
                .all(eventId);
            const out = [];
            for (const row of rows) {
                const kind = text(row['target_kind']);
                if (kind !== 'impression' && kind !== 'term')
                    continue;
                out.push({ kind, id: text(row['target_id']) });
            }
            return out;
        },
        sourcesOf,
        count() {
            const row = conn().prepare('SELECT count(*) AS c FROM persons').get();
            return numeric(row?.['c']);
        },
        verify() {
            const issues = [];
            const noRelation = numeric(conn()
                .prepare('SELECT count(*) AS c FROM persons p LEFT JOIN relations r ON r.who = p.who WHERE r.who IS NULL')
                .get()?.['c']);
            if (noRelation > 0)
                issues.push(`卡片缺关系行 ${noRelation}`);
            const dangling = numeric(conn()
                .prepare(`SELECT count(*) AS c FROM person_sources s
             WHERE (s.target_kind = 'impression'
                    AND NOT EXISTS (SELECT 1 FROM impressions i WHERE i.id = s.target_id))
                OR (s.target_kind = 'term'
                    AND NOT EXISTS (SELECT 1 FROM terms t WHERE t.id = s.target_id))`)
                .get()?.['c']);
            if (dangling > 0)
                issues.push(`依据指向已删条目 ${dangling}`);
            return issues;
        },
    };
}
