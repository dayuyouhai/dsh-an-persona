const BACKFILL_KEY = 'statement.backfill.v1';
function rowOf(raw) {
    return {
        id: String(raw['id'] ?? ''),
        at: String(raw['at'] ?? ''),
        scope: String(raw['scope'] ?? ''),
        quote: String(raw['quote'] ?? ''),
        chatId: String(raw['chat_id'] ?? ''),
        kind: String(raw['kind'] ?? ''),
        who: String(raw['who'] ?? ''),
    };
}
function whereOf(options) {
    const clauses = [];
    const args = [];
    if (options?.scope !== undefined && options.scope !== '') {
        clauses.push('scope = ?');
        args.push(options.scope);
    }
    if (options?.since !== undefined && options.since !== '') {
        clauses.push('at >= ?');
        args.push(options.since);
    }
    if (options?.until !== undefined && options.until !== '') {
        clauses.push('at <= ?');
        args.push(options.until);
    }
    return { sql: clauses.length === 0 ? '' : ` WHERE ${clauses.join(' AND ')}`, args };
}
export function createStatementStore(handle) {
    const insert = (seed) => {
        const db = handle.db;
        db.prepare('INSERT OR REPLACE INTO statements (id, at, scope, quote, chat_id, kind, who, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(seed.id, seed.at, seed.scope, seed.quote, seed.chatId, seed.kind, seed.who ?? '', new Date().toISOString());
    };
    return {
        put(seed) {
            insert(seed);
        },
        putMany(seeds) {
            const now = new Date().toISOString();
            const db = handle.db;
            const stmt = db.prepare('INSERT OR REPLACE INTO statements (id, at, scope, quote, chat_id, kind, who, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            for (const seed of seeds) {
                stmt.run(seed.id, seed.at, seed.scope, seed.quote, seed.chatId, seed.kind, seed.who ?? '', now);
            }
        },
        recent(options) {
            const db = handle.db;
            const where = whereOf(options);
            const limit = Math.max(1, Math.min(5000, options?.limit ?? 500));
            const sql = `SELECT id, at, scope, quote, chat_id, kind, who FROM statements${where.sql} ORDER BY at DESC LIMIT ?`;
            return db.prepare(sql).all(...where.args, limit).map(rowOf);
        },
        search(needles, options) {
            const db = handle.db;
            const where = whereOf(options);
            const clean = needles.map((needle) => needle.trim()).filter((needle) => needle !== '');
            const clauses = [];
            const args = [...where.args];
            for (const needle of clean) {
                clauses.push('instr(quote, ?) > 0');
                args.push(needle);
            }
            const limit = Math.max(1, Math.min(500, options?.limit ?? 20));
            const filter = clauses.length === 0 ? where.sql : `${where.sql}${where.sql === '' ? ' WHERE ' : ' AND '}(${clauses.join(' OR ')})`;
            const sql = `SELECT id, at, scope, quote, chat_id, kind, who FROM statements${filter} ORDER BY at DESC LIMIT ?`;
            return db.prepare(sql).all(...args, limit).map(rowOf);
        },
        count() {
            const row = handle.db.prepare('SELECT count(*) AS c FROM statements').get();
            return Number(row['c'] ?? 0);
        },
        hasBackfill() {
            const row = handle.db.prepare('SELECT value FROM meta WHERE key = ?').get(BACKFILL_KEY);
            return row !== undefined;
        },
        markBackfill(at) {
            handle.db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(BACKFILL_KEY, at);
        },
    };
}
