import { parseFactQuotes } from './fact_quote.js';
function text(value) {
    return typeof value === 'string' ? value : '';
}
function numeric(value) {
    if (typeof value === 'number' && Number.isFinite(value))
        return value;
    if (typeof value === 'bigint')
        return Number(value);
    return 0;
}
function quotesOf(raw, fallback) {
    return parseFactQuotes(raw, fallback);
}
const SELECT = `SELECT f.id, f.person_id, f.claim, f.slot, f.value, f.polarity, f.single_value,
  f.statement_id, f.source, f.revision_of, f.valid_from, f.valid_to, f.updated_at, f.quotes,
  s.quote AS st_quote, s.at AS st_at, s.chat_id AS st_chat
  FROM fact_claims f
  LEFT JOIN statements s ON s.id = f.statement_id`;
function normalizeLegacyFallback(row) {
    const quote = text(row['quote']).trim();
    const chatId = text(row['chat_id']).trim();
    const at = text(row['quote_at']).trim();
    if (quote === '' || chatId === '' || at === '')
        return undefined;
    return { chatId, quote, at };
}
function entryOf(row) {
    const statementQuote = text(row['st_quote']);
    const statementAt = text(row['st_at']);
    const statementChat = text(row['st_chat']);
    const fallback = statementQuote === '' || statementAt === '' || statementChat === ''
        ? undefined
        : { chatId: statementChat, quote: statementQuote, at: statementAt };
    const parsed = quotesOf(row['quotes'], fallback);
    return {
        id: text(row['id']),
        personId: text(row['person_id']),
        text: text(row['claim']).trim() || statementQuote,
        slot: text(row['slot']),
        value: text(row['value']),
        polarity: text(row['polarity']) || 'positive',
        singleValue: numeric(row['single_value']) === 1,
        statementId: text(row['statement_id']),
        source: text(row['source']) || 'guard',
        revisionOf: text(row['revision_of']),
        validFrom: text(row['valid_from']),
        validTo: text(row['valid_to']),
        updatedAt: text(row['updated_at']),
        quotes: parsed.quotes,
        ...(parsed.legacy.length === 0 ? {} : { legacyQuotes: parsed.legacy }),
    };
}
export function createFactView(db) {
    if (db === undefined) {
        return {
            active: () => [],
            history: () => [],
            get: () => undefined,
            isFactId: () => false,
            impressionIdOf: () => '',
            hasActiveFor: () => false,
            count: () => 0,
            verify: () => ['fact_view:no-db'],
        };
    }
    const active = (personId) => {
        if (personId === '')
            return [];
        const rows = db.prepare(`${SELECT} WHERE f.person_id = ? AND f.status = 'active'
        AND f.slot <> '' AND f.value <> '' AND f.statement_id <> '' AND f.expr_json <> ''
        AND s.id IS NOT NULL
       ORDER BY f.valid_from DESC, f.updated_at DESC, f.id`).all(personId);
        return rows.map(entryOf);
    };
    const get = (id) => {
        if (id === '')
            return undefined;
        const row = db.prepare(`${SELECT} WHERE f.id = ? AND f.status = 'active' AND s.id IS NOT NULL`).get(id);
        return row === undefined ? undefined : entryOf(row);
    };
    return {
        active,
        history(personId) {
            if (personId === '')
                return [];
            const rows = db.prepare(`${SELECT} WHERE f.person_id = ? AND f.status <> 'active'
         ORDER BY f.updated_at DESC, f.id`).all(personId);
            return rows.map(entryOf);
        },
        get,
        isFactId(id) {
            if (id === '')
                return false;
            return db.prepare('SELECT 1 FROM fact_claims WHERE id = ? OR impression_id = ? LIMIT 1').get(id, id) !== undefined;
        },
        impressionIdOf(id) {
            if (id === '')
                return '';
            const row = db.prepare('SELECT impression_id FROM fact_claims WHERE id = ? OR impression_id = ? LIMIT 1').get(id, id);
            return text(row?.['impression_id']);
        },
        hasActiveFor(personId) {
            if (personId === '')
                return false;
            return db.prepare("SELECT 1 FROM fact_claims WHERE person_id = ? AND status = 'active' LIMIT 1").get(personId) !== undefined;
        },
        count(personId) {
            const row = personId === undefined || personId === ''
                ? db.prepare("SELECT count(*) AS c FROM fact_claims WHERE status = 'active'").get()
                : db.prepare("SELECT count(*) AS c FROM fact_claims WHERE status = 'active' AND person_id = ?").get(personId);
            return numeric(row?.['c']);
        },
        verify() {
            const problems = [];
            const rows = db.prepare(`SELECT f.id, f.person_id, f.slot, f.value, f.statement_id, f.expr_json,
                s.id AS st_id
           FROM fact_claims f LEFT JOIN statements s ON s.id = f.statement_id
          WHERE f.status = 'active'`).all();
            for (const row of rows) {
                const id = text(row['id']);
                if (text(row['person_id']) === '')
                    problems.push(`fact_view:active-person-missing:${id}`);
                if (text(row['slot']) === '' || text(row['value']) === '')
                    problems.push(`fact_view:active-slot-missing:${id}`);
                if (text(row['statement_id']) === '' || text(row['st_id']) === '')
                    problems.push(`fact_view:active-statement-missing:${id}`);
                if (text(row['expr_json']) === '')
                    problems.push(`fact_view:active-expr-missing:${id}`);
            }
            const legacyRows = db.prepare("SELECT id, quote, chat_id, quote_at, quotes FROM fact_claims WHERE status = 'active'").all();
            for (const row of legacyRows) {
                const fallback = normalizeLegacyFallback(row);
                const parsed = parseFactQuotes(row['quotes'], fallback);
                if (parsed.legacy.length > 0)
                    problems.push(`fact_view:legacy-quotes:${text(row['id'])}`);
            }
            const duplicate = db.prepare(`SELECT person_id, slot, value, polarity, count(*) AS n
           FROM fact_claims WHERE status = 'active' AND single_value = 0
          GROUP BY person_id, slot, value, polarity HAVING n > 1`).all();
            for (const row of duplicate) {
                problems.push(`fact_view:multi-duplicate:${text(row['person_id'])}:${text(row['slot'])}:${text(row['value'])}`);
            }
            const legacy = db.prepare("SELECT count(*) AS n FROM impressions WHERE kind = 'fact' AND fact_legacy = 0").get();
            const legacyCount = numeric(legacy?.['n']);
            if (legacyCount > 0)
                problems.push(`fact_view:legacy-fact-not-marked:${legacyCount}`);
            return problems;
        },
    };
}
