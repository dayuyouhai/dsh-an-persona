import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { normalizePersonId, personOfScope } from '../../core/identity.js';
export const FACT_CLAIM_DDL = `
CREATE TABLE IF NOT EXISTS fact_claims (
  id              TEXT PRIMARY KEY,
  who             TEXT NOT NULL,
  person_id       TEXT NOT NULL DEFAULT '',
  claim           TEXT NOT NULL DEFAULT '',
  expr_json       TEXT NOT NULL DEFAULT '',
  quote           TEXT NOT NULL DEFAULT '',
  quotes          TEXT NOT NULL DEFAULT '[]',
  chat_id         TEXT NOT NULL DEFAULT '',
  quote_at        TEXT NOT NULL DEFAULT '',
  quote_verified  INTEGER NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'pending',
  reason_code     TEXT NOT NULL DEFAULT '',
  evidence        TEXT NOT NULL DEFAULT '',
  verifier        TEXT NOT NULL DEFAULT '',
  nli_label       TEXT NOT NULL DEFAULT '',
  nli_confidence  REAL NOT NULL DEFAULT 0,
  nli_margin      REAL NOT NULL DEFAULT 0,
  model_hash      TEXT NOT NULL DEFAULT '',
  slot            TEXT NOT NULL DEFAULT '',
  value           TEXT NOT NULL DEFAULT '',
  polarity        TEXT NOT NULL DEFAULT 'positive',
  single_value    INTEGER NOT NULL DEFAULT 0,
  statement_id    TEXT NOT NULL DEFAULT '',
  source          TEXT NOT NULL DEFAULT 'guard',
  revision_of     TEXT NOT NULL DEFAULT '',
  valid_from      TEXT NOT NULL DEFAULT '',
  valid_to        TEXT NOT NULL DEFAULT '',
  attempts        INTEGER NOT NULL DEFAULT 0,
  last_error      TEXT NOT NULL DEFAULT '',
  next_at         TEXT NOT NULL,
  impression_id   TEXT REFERENCES impressions (id) ON DELETE SET NULL,
  superseded_by   TEXT NOT NULL DEFAULT '',
  reviewed_by     TEXT NOT NULL DEFAULT '',
  reviewed_at     TEXT NOT NULL DEFAULT '',
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  verified_at     TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS fact_claims_due ON fact_claims (status, next_at);
CREATE INDEX IF NOT EXISTS fact_claims_who_slot ON fact_claims (who, slot, status);
CREATE INDEX IF NOT EXISTS fact_claims_impression ON fact_claims (impression_id);
CREATE TABLE IF NOT EXISTS fact_audit_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id    TEXT NOT NULL REFERENCES fact_claims (id) ON DELETE CASCADE,
  at          TEXT NOT NULL,
  actor       TEXT NOT NULL,
  action      TEXT NOT NULL,
  from_status TEXT NOT NULL DEFAULT '',
  to_status   TEXT NOT NULL DEFAULT '',
  reason_code TEXT NOT NULL DEFAULT '',
  note        TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS fact_audit_events_claim ON fact_audit_events (claim_id, at);
`;
function ensureExprColumn(db) {
    const columns = db.prepare('PRAGMA table_info(fact_claims)').all();
    if (!columns.some((column) => text(column['name']) === 'expr_json')) {
        db.exec("ALTER TABLE fact_claims ADD COLUMN expr_json TEXT NOT NULL DEFAULT ''");
    }
    db.exec("UPDATE fact_claims SET status = 'disputed', reason_code = 'legacy_no_expr' WHERE status = 'active' AND expr_json = ''");
    db.exec("UPDATE fact_claims SET status = 'rejected', reason_code = 'legacy_no_expr' WHERE status = 'pending' AND expr_json = ''");
}
function ensurePersonColumn(db) {
    const columns = db.prepare('PRAGMA table_info(fact_claims)').all();
    if (!columns.some((column) => text(column['name']) === 'person_id')) {
        db.exec("ALTER TABLE fact_claims ADD COLUMN person_id TEXT NOT NULL DEFAULT ''");
    }
    db.exec('CREATE INDEX IF NOT EXISTS fact_claims_person_slot ON fact_claims (person_id, slot, status)');
}
function ensureWindowColumns(db) {
    const columns = db.prepare('PRAGMA table_info(fact_claims)').all();
    const names = new Set(columns.map((column) => text(column['name'])));
    if (!names.has('valid_from'))
        db.exec("ALTER TABLE fact_claims ADD COLUMN valid_from TEXT NOT NULL DEFAULT ''");
    if (!names.has('valid_to'))
        db.exec("ALTER TABLE fact_claims ADD COLUMN valid_to TEXT NOT NULL DEFAULT ''");
    db.exec("UPDATE fact_claims SET valid_from = substr(quote_at, 1, 10) WHERE valid_from = '' AND quote_at <> ''");
}
export function ensureFactLedgerColumns(db) {
    const columns = db.prepare('PRAGMA table_info(fact_claims)').all();
    const names = new Set(columns.map((column) => text(column['name'])));
    if (!names.has('polarity'))
        db.exec("ALTER TABLE fact_claims ADD COLUMN polarity TEXT NOT NULL DEFAULT 'positive'");
    if (!names.has('single_value'))
        db.exec('ALTER TABLE fact_claims ADD COLUMN single_value INTEGER NOT NULL DEFAULT 0');
    if (!names.has('statement_id'))
        db.exec("ALTER TABLE fact_claims ADD COLUMN statement_id TEXT NOT NULL DEFAULT ''");
    if (!names.has('source'))
        db.exec("ALTER TABLE fact_claims ADD COLUMN source TEXT NOT NULL DEFAULT 'guard'");
    if (!names.has('revision_of'))
        db.exec("ALTER TABLE fact_claims ADD COLUMN revision_of TEXT NOT NULL DEFAULT ''");
    db.exec("UPDATE fact_claims SET statement_id = 'st:' || chat_id WHERE statement_id = '' AND chat_id <> ''");
}
const FACT_LEDGER_GUARDS = `
CREATE INDEX IF NOT EXISTS fact_claims_person_statement ON fact_claims (person_id, statement_id);
CREATE UNIQUE INDEX IF NOT EXISTS fact_claims_single_active
  ON fact_claims (person_id, slot)
  WHERE status = 'active' AND single_value = 1;
CREATE UNIQUE INDEX IF NOT EXISTS fact_claims_multi_active
  ON fact_claims (person_id, slot, value, polarity)
  WHERE status = 'active' AND single_value = 0;
CREATE TRIGGER IF NOT EXISTS fact_claims_active_insert_guard
BEFORE INSERT ON fact_claims
WHEN NEW.status = 'active' AND (
  trim(NEW.person_id) = '' OR trim(NEW.slot) = '' OR trim(NEW.value) = ''
  OR trim(NEW.statement_id) = '' OR trim(NEW.expr_json) = ''
)
BEGIN
  SELECT RAISE(ABORT, 'fact_claims:active-incomplete');
END;
CREATE TRIGGER IF NOT EXISTS fact_claims_active_update_guard
BEFORE UPDATE ON fact_claims
WHEN NEW.status = 'active' AND (
  trim(NEW.person_id) = '' OR trim(NEW.slot) = '' OR trim(NEW.value) = ''
  OR trim(NEW.statement_id) = '' OR trim(NEW.expr_json) = ''
)
BEGIN
  SELECT RAISE(ABORT, 'fact_claims:active-incomplete');
END;
CREATE TRIGGER IF NOT EXISTS fact_claims_active_delete_guard
BEFORE DELETE ON fact_claims
WHEN OLD.status = 'active'
BEGIN
  SELECT RAISE(ABORT, 'fact_claims:active-delete');
END;
CREATE TRIGGER IF NOT EXISTS impressions_fact_insert_guard
BEFORE INSERT ON impressions
WHEN NEW.kind = 'fact' AND NEW.fact_legacy = 0
BEGIN
  SELECT RAISE(ABORT, 'impressions:fact-readonly');
END;
CREATE TRIGGER IF NOT EXISTS impressions_fact_update_guard
BEFORE UPDATE ON impressions
WHEN (NEW.kind = 'fact' OR OLD.kind = 'fact')
  AND NOT (OLD.fact_legacy = 0 AND NEW.fact_legacy = 1)
BEGIN
  SELECT RAISE(ABORT, 'impressions:fact-readonly');
END;
CREATE TRIGGER IF NOT EXISTS impressions_fact_delete_guard
BEFORE DELETE ON impressions
WHEN OLD.kind = 'fact' AND EXISTS (
  SELECT 1 FROM fact_claims WHERE impression_id = OLD.id AND status = 'active'
)
BEGIN
  SELECT RAISE(ABORT, 'impressions:fact-has-active-claim');
END;
`;
export function ensureFactLedgerGuards(db) {
    db.exec(FACT_LEDGER_GUARDS);
}
function backfillPersonIds(db) {
    const byScope = new Map();
    try {
        const accounts = db.prepare('SELECT source_scope, person_id FROM person_account').all();
        for (const row of accounts) {
            const scope = text(row['source_scope']);
            const personId = text(row['person_id']);
            if (scope !== '' && personId !== '')
                byScope.set(scope, personId);
        }
    }
    catch {
    }
    const rows = db.prepare("SELECT id, who FROM fact_claims WHERE person_id = ''").all();
    const update = db.prepare('UPDATE fact_claims SET person_id = ? WHERE id = ?');
    let filled = 0;
    for (const row of rows) {
        const id = text(row['id']);
        const who = text(row['who']);
        if (id === '' || who === '')
            continue;
        const normalized = normalizePersonId(who);
        const personId = byScope.get(who) ?? (normalized.ok ? normalized.personId : personOfScope(who));
        if (personId === '')
            continue;
        update.run(personId, id);
        filled += 1;
    }
    return filled;
}
function text(value) {
    return typeof value === 'string' ? value : '';
}
function hasOldTable(db) {
    const row = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'fact_audits'").get();
    return row !== undefined;
}
function backupOldDb(db, path) {
    if (path === undefined || path === '' || existsSync(path))
        return;
    mkdirSync(dirname(path), { recursive: true });
    db.exec(`VACUUM INTO '${path.replace(/'/g, "''")}'`);
}
function quoteOf(raw) {
    let parsed;
    try {
        parsed = JSON.parse(raw);
    }
    catch {
        parsed = undefined;
    }
    if (!Array.isArray(parsed))
        return { chatId: '', quote: '', at: '', all: [] };
    const all = [];
    for (const item of parsed) {
        if (typeof item !== 'object' || item === null)
            continue;
        const row = item;
        all.push({ chatId: text(row['chatId']), quote: text(row['quote']), at: text(row['at']) });
    }
    const first = all[0];
    return { chatId: first?.chatId ?? '', quote: first?.quote ?? '', at: first?.at ?? '', all };
}
function quoteInRecord(db, chatId, quote) {
    if (chatId === '' || quote === '')
        return false;
    try {
        const row = db.prepare("SELECT body FROM records WHERE kind = 'chat' AND id = ? LIMIT 1").get(chatId);
        if (row === undefined || typeof row.body !== 'string')
            return false;
        const body = JSON.parse(row.body);
        return typeof body.text === 'string' && body.text.includes(quote);
    }
    catch {
        return false;
    }
}
function migrateOldRows(db) {
    const rows = db.prepare(`SELECT a.*, i.text AS fact_text, i.quotes AS fact_quotes
       FROM fact_audits a LEFT JOIN impressions i ON i.id = a.impression_id`).all();
    const insert = db.prepare(`INSERT OR IGNORE INTO fact_claims
       (id, who, claim, expr_json, quote, quotes, chat_id, quote_at, quote_verified, status, reason_code,
        evidence, verifier, nli_label, nli_confidence, nli_margin, model_hash, slot, value,
        attempts, last_error, next_at, impression_id, superseded_by, reviewed_by, reviewed_at,
        created_at, updated_at, verified_at)
     VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0, 0, '', ?, ?, ?, ?, ?, ?, '', 'legacy', '', ?, ?, ?)`);
    const event = db.prepare(`INSERT INTO fact_audit_events
       (claim_id, at, actor, action, from_status, to_status, reason_code, note)
     VALUES (?, ?, 'migration', 'import', ?, ?, ?, ?)`);
    let migrated = 0;
    for (const row of rows) {
        const id = text(row.impression_id);
        if (id === '')
            continue;
        const status0 = text(row.status);
        if (status0 !== 'pending' && status0 !== 'active' && status0 !== 'rejected' && status0 !== 'disputed')
            continue;
        const parsed = quoteOf(text(row.fact_quotes));
        const quote = parsed.quote;
        const verified = quote !== '' && (quoteInRecord(db, parsed.chatId, quote) || text(row.fact_text).includes(quote));
        const status = status0 === 'active' ? 'disputed' : status0 === 'pending' ? 'rejected' : status0;
        const reason = status0 === 'active'
            ? verified ? 'legacy_no_expr' : 'legacy_unverified'
            : status0 === 'pending' ? 'legacy_no_expr' : 'legacy';
        const now = text(row.updated_at) || new Date().toISOString();
        insert.run(id, text(row.who), text(row.claim), quote, JSON.stringify(parsed.all), parsed.chatId, parsed.at, verified ? 1 : 0, status, reason, verified ? quote : text(row.evidence), 'legacy', text(row.slot), text(row.value), Number(row.attempts) || 0, text(row.last_error), text(row.next_at) || now, id, text(row.created_at) || now, now, text(row.verified_at));
        event.run(id, now, status0, status, reason, verified ? 'quote_verified' : 'quote_unverified');
        migrated += 1;
    }
    return migrated;
}
export function ensureFactClaimTables(db, options = {}) {
    const old = hasOldTable(db);
    if (old)
        backupOldDb(db, options.backupPath);
    db.exec(FACT_CLAIM_DDL);
    ensureExprColumn(db);
    ensurePersonColumn(db);
    ensureFactLedgerColumns(db);
    if (!old) {
        backfillPersonIds(db);
        ensureWindowColumns(db);
        if (options.guards !== false)
            ensureFactLedgerGuards(db);
        return;
    }
    db.exec('BEGIN IMMEDIATE');
    try {
        migrateOldRows(db);
        db.exec('DROP TABLE fact_audits');
        db.exec('COMMIT');
    }
    catch (error) {
        db.exec('ROLLBACK');
        throw error;
    }
    backfillPersonIds(db);
    ensureWindowColumns(db);
    if (options.guards !== false)
        ensureFactLedgerGuards(db);
}
