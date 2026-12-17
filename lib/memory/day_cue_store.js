import { queryHashOf } from './retrieval_trace.js';
const ASK_LIMIT = 200;
const BACKOFF_MINUTES = [10, 20, 30];
const ASK_DDL = `
CREATE TABLE IF NOT EXISTS day_cue_asks (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'day',
  query TEXT NOT NULL,
  source TEXT NOT NULL,
  at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  dead INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NOT NULL DEFAULT '',
  next_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS day_cue_asks_pending ON day_cue_asks (kind, dead, at);
`;
const FAILURE_DDL = `
CREATE TABLE IF NOT EXISTS day_cue_failures (
  id TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  dead INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NOT NULL DEFAULT '',
  next_at TEXT NOT NULL DEFAULT ''
);
`;
function nextIso(now, attempts) {
    const minutes = BACKOFF_MINUTES[Math.min(Math.max(attempts - 1, 0), BACKOFF_MINUTES.length - 1)] ?? 30;
    return new Date(now + minutes * 60_000).toISOString();
}
function normKind(value) {
    return value === 'fact' ? 'fact' : 'day';
}
export function createDayCueAskStore(handle) {
    handle.db.exec(ASK_DDL);
    const rowOf = (raw) => {
        if (raw === undefined)
            return undefined;
        return {
            id: String(raw['id'] ?? ''),
            kind: String(raw['kind'] ?? 'day'),
            query: String(raw['query'] ?? ''),
            source: String(raw['source'] ?? ''),
            at: String(raw['at'] ?? ''),
            attempts: Number(raw['attempts'] ?? 0),
            dead: Number(raw['dead'] ?? 0) === 1,
            lastError: String(raw['last_error'] ?? ''),
            nextAt: String(raw['next_at'] ?? ''),
        };
    };
    return {
        add(input) {
            const query = input.query.trim();
            if (query === '')
                return false;
            const kind = normKind(input.kind);
            const id = `${kind}:${queryHashOf(query)}`;
            const result = handle.db.prepare(`INSERT INTO day_cue_asks (id, kind, query, source, at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO NOTHING`).run(id, kind, query, input.source, input.at);
            if (Number(result.changes) > 0) {
                handle.db.prepare(`DELETE FROM day_cue_asks WHERE id NOT IN (
             SELECT id FROM day_cue_asks ORDER BY at DESC, id DESC LIMIT ${ASK_LIMIT}
           )`).run();
            }
            return Number(result.changes) > 0;
        },
        pending(kind, now, limit = 50) {
            const size = Math.max(1, Math.min(ASK_LIMIT, Math.floor(limit)));
            const nowIso = new Date(now).toISOString();
            const rows = handle.db.prepare(`SELECT id, kind, query, source, at, attempts, dead, last_error, next_at FROM day_cue_asks
         WHERE kind = ? AND dead = 0 AND (next_at = '' OR next_at <= ?)
         ORDER BY at ASC, id ASC LIMIT ?`).all(normKind(kind), nowIso, size);
            return rows.map((row) => rowOf(row)).filter((row) => row !== undefined);
        },
        count(kind) {
            const row = handle.db.prepare('SELECT count(*) AS c FROM day_cue_asks WHERE kind = ? AND dead = 0')
                .get(normKind(kind));
            return Number(row?.['c'] ?? 0);
        },
        fail(id, error, now) {
            const row = handle.db.prepare('SELECT attempts FROM day_cue_asks WHERE id = ?').get(id);
            const attempts = Number(row?.['attempts'] ?? 0) + 1;
            const dead = attempts >= 3;
            handle.db.prepare('UPDATE day_cue_asks SET attempts = ?, dead = ?, last_error = ?, next_at = ? WHERE id = ?').run(attempts, dead ? 1 : 0, error.slice(0, 300), dead ? '' : nextIso(now, attempts), id);
            return { dead, attempts };
        },
        resolve(id) {
            handle.db.prepare('DELETE FROM day_cue_asks WHERE id = ?').run(id);
        },
        releaseAll(kind) {
            handle.db.prepare('UPDATE day_cue_asks SET dead = 0, next_at = ? WHERE kind = ?').run('', normKind(kind));
        },
    };
}
export function createDayCueFailureStore(handle) {
    handle.db.exec(FAILURE_DDL);
    return {
        get(key) {
            const raw = handle.db.prepare('SELECT id, attempts, dead, last_error, next_at FROM day_cue_failures WHERE id = ?').get(key);
            if (raw === undefined)
                return undefined;
            return {
                key: String(raw['id'] ?? ''),
                attempts: Number(raw['attempts'] ?? 0),
                dead: Number(raw['dead'] ?? 0) === 1,
                nextAt: String(raw['next_at'] ?? ''),
                lastError: String(raw['last_error'] ?? ''),
            };
        },
        fail(key, error, now) {
            const current = handle.db.prepare('SELECT attempts FROM day_cue_failures WHERE id = ?').get(key);
            const attempts = Number(current?.['attempts'] ?? 0) + 1;
            const dead = attempts >= 3;
            const nextAt = dead ? '' : nextIso(now, attempts);
            handle.db.prepare(`INSERT INTO day_cue_failures (id, attempts, dead, last_error, next_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET attempts = excluded.attempts, dead = excluded.dead,
           last_error = excluded.last_error, next_at = excluded.next_at`).run(key, attempts, dead ? 1 : 0, error.slice(0, 300), nextAt);
            return { dead, attempts };
        },
        clear(key) {
            handle.db.prepare('DELETE FROM day_cue_failures WHERE id = ?').run(key);
        },
        clearAll() {
            handle.db.prepare('DELETE FROM day_cue_failures').run();
        },
        latestError() {
            const row = handle.db.prepare('SELECT last_error FROM day_cue_failures WHERE last_error <> \'\' ORDER BY rowid DESC LIMIT 1').get();
            return row === undefined ? undefined : String(row['last_error'] ?? '');
        },
    };
}
