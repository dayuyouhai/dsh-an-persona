export class DbBrowseError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.name = 'DbBrowseError';
        this.code = code;
    }
}
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const MAX_QUERY = 200;
const MAX_VALUE = 32_768;
const MAX_GROUPS = 60;
const HITS_PER_COLUMN = 5;
const SEARCH_BUDGET_MS = 350;
const SEARCH_COLUMNS = {
    records: ['body'],
    memory_chunks: ['text'],
    artifacts: ['text'],
    versions: ['body', 'note', 'reason'],
    mind: ['text', 'why'],
    impressions: ['text', 'why'],
    terms: ['text', 'why'],
    persons: ['name', 'role'],
    person_account: ['label'],
    relations: ['why', 'stage'],
    meta: ['value'],
    subplugin_state: ['value'],
    vector_meta: ['model'],
};
const REFERENCE_COLUMN = /^(id|rid|who|scope|.*_id|.*_hash|hash|message_ids|at|created_at|updated_at|first_at|last_at|at_start|at_end)$/;
const SEARCH_PRIORITY = [
    'records', 'memory_chunks', 'artifacts', 'versions', 'mind',
    'impressions', 'terms', 'persons', 'relations', 'meta', 'subplugin_state',
];
const GROUPS = [
    ['memory', /^(records|memory_chunks|artifacts|artifact_occurrences)$/],
    ['persona', /^(versions|mind|mind_sources)$/],
    ['people', /^(persons|person_account|relations|impressions|terms|person_sources)$/],
    ['index', /^(vectors|vector_meta|vector_segments|vector_chunk_rows|vector_dead)$/],
    ['ledger', /^(meta|subplugin_state|index_outbox|index_checkpoint|vector_outbox|vector_checkpoint)$/],
];
function textOf(value) {
    return typeof value === 'string' ? value : '';
}
function numberish(value) {
    if (typeof value === 'number' && Number.isFinite(value))
        return value;
    if (typeof value === 'bigint')
        return Number(value);
    return 0;
}
function quoteIdent(name) {
    return `"${name.replace(/"/g, '""')}"`;
}
function groupOf(name, type) {
    if (type === 'view' || name.startsWith('sqlite_') || name.endsWith('_fts') || name.includes('_fts_'))
        return 'shadow';
    for (const [group, pattern] of GROUPS) {
        if (pattern.test(name))
            return group;
    }
    return 'other';
}
function likePattern(query) {
    return `%${query.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_')}%`;
}
function parseCursor(raw, wantsRowid) {
    if (raw === undefined || raw === '')
        return undefined;
    const match = /^(rid|o):(\d+)$/.exec(raw);
    if (match === null)
        throw new DbBrowseError('bad-cursor', raw);
    const value = Number.parseInt(match[2], 10);
    if (!Number.isSafeInteger(value) || value < 0)
        throw new DbBrowseError('bad-cursor', raw);
    const wants = wantsRowid ? 'rid' : 'o';
    if (match[1] !== wants)
        throw new DbBrowseError('bad-cursor', raw);
    return value;
}
function cellValue(value) {
    if (value === null || value === undefined)
        return null;
    if (typeof value === 'string')
        return value.length > MAX_VALUE ? `${value.slice(0, MAX_VALUE)}…` : value;
    if (typeof value === 'number')
        return Number.isFinite(value) ? value : String(value);
    if (typeof value === 'bigint') {
        return value <= BigInt(Number.MAX_SAFE_INTEGER) && value >= BigInt(Number.MIN_SAFE_INTEGER)
            ? Number(value)
            : value.toString();
    }
    if (value instanceof Uint8Array)
        return `<blob ${value.byteLength} B>`;
    if (typeof value === 'boolean')
        return value ? 1 : 0;
    return String(value);
}
function snippetOf(value, query) {
    const at = value.toLowerCase().indexOf(query.toLowerCase());
    if (at < 0)
        return value.slice(0, 120);
    const start = Math.max(0, at - 36);
    const end = Math.min(value.length, at + query.length + 64);
    return `${start > 0 ? '…' : ''}${value.slice(start, end)}${end < value.length ? '…' : ''}`;
}
function messageOf(error) {
    return error instanceof Error ? error.message : String(error);
}
async function yieldNow() {
    await new Promise((resolve) => setImmediate(resolve));
}
export function createDbBrowser(handle) {
    const db = () => handle.db;
    const listTables = () => {
        const rows = db().prepare("SELECT name, type, sql FROM sqlite_master WHERE type IN ('table', 'view') ORDER BY name").all();
        return rows.map((row) => ({ name: textOf(row.name), type: textOf(row.type), sql: typeof row.sql === 'string' ? row.sql : null }));
    };
    const columnsOf = (table) => {
        const rows = db().prepare('SELECT name, type, pk FROM pragma_table_info(?)').all(table);
        return rows.map((row) => ({
            name: textOf(row['name']),
            type: textOf(row['type']),
            pk: numberish(row['pk']),
        }));
    };
    const metaOf = (table) => listTables().find((row) => row.name === table);
    const searchableOf = (table, columns) => {
        const declared = SEARCH_COLUMNS[table];
        if (declared !== undefined) {
            return declared.filter((name) => columns.some((column) => column.name === name));
        }
        return columns
            .filter((column) => /TEXT/i.test(column.type) && !REFERENCE_COLUMN.test(column.name))
            .map((column) => column.name);
    };
    const countOf = (table) => {
        const row = db().prepare(`SELECT COUNT(*) AS n FROM ${quoteIdent(table)}`).get();
        return numberish(row?.['n']);
    };
    const tables = async () => {
        const degraded = [];
        const out = [];
        for (const row of listTables()) {
            const group = groupOf(row.name, row.type);
            const hidden = group === 'shadow';
            let rows = null;
            let searchable = false;
            if (!hidden) {
                try {
                    rows = countOf(row.name);
                }
                catch (error) {
                    degraded.push(`${row.name}:${messageOf(error)}`);
                }
                try {
                    searchable = searchableOf(row.name, columnsOf(row.name)).length > 0;
                }
                catch (error) {
                    degraded.push(`${row.name}.columns:${messageOf(error)}`);
                }
            }
            out.push({
                name: row.name,
                group,
                hidden,
                rows,
                searchable,
                sql: row.sql ?? '',
            });
            await yieldNow();
        }
        let schemaVersion = '';
        try {
            const row = db().prepare("SELECT value FROM meta WHERE key = 'schema_version'").get();
            schemaVersion = textOf(row?.['value']);
        }
        catch {
        }
        return {
            path: handle.path,
            bytes: handle.stats().bytes,
            schemaVersion,
            generatedAt: new Date().toISOString(),
            tables: out,
            degraded,
        };
    };
    const rows = async (query) => {
        const started = Date.now();
        const table = query.table;
        const meta = metaOf(table);
        if (meta === undefined)
            throw new DbBrowseError('bad-table', table);
        const columns = columnsOf(table);
        if (columns.length === 0)
            throw new DbBrowseError('bad-table', table);
        const hasRowid = meta.type === 'table' && !/without\s+rowid/i.test(meta.sql ?? '');
        const pk = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
        const limit = Number.isFinite(query.limit)
            ? Math.min(MAX_LIMIT, Math.max(1, Math.floor(query.limit)))
            : DEFAULT_LIMIT;
        const q = (query.q ?? '').trim().slice(0, MAX_QUERY);
        const requestedCol = (query.col ?? '').trim();
        let filterColumns = [];
        if (requestedCol !== '') {
            if (!columns.some((column) => column.name === requestedCol))
                throw new DbBrowseError('bad-column', requestedCol);
            filterColumns = [requestedCol];
        }
        else {
            filterColumns = searchableOf(table, columns);
        }
        const filters = [];
        const filterParams = [];
        if (q !== '' && filterColumns.length > 0) {
            filters.push(`(${filterColumns.map((name) => `${quoteIdent(name)} LIKE ? ESCAPE '\\'`).join(' OR ')})`);
            for (const _ of filterColumns)
                filterParams.push(likePattern(q));
        }
        const cursor = parseCursor(query.cursor, hasRowid);
        const where = [...filters];
        const params = [...filterParams];
        if (hasRowid && cursor !== undefined) {
            where.push('rowid < ?');
            params.push(cursor);
        }
        const whereSql = where.length === 0 ? '' : ` WHERE ${where.join(' AND ')}`;
        const select = columns.map((column) => `${quoteIdent(column.name)} AS ${quoteIdent(column.name)}`).join(', ');
        const order = hasRowid
            ? 'rowid DESC'
            : (pk.length === 0
                ? `${quoteIdent(columns[0]?.name ?? 'rowid')} ASC`
                : pk.map((column) => `${quoteIdent(column.name)} ASC`).join(', '));
        const limitParam = limit + 1;
        const sql = hasRowid
            ? `SELECT rowid AS "__cursor", ${select} FROM ${quoteIdent(table)}${whereSql} ORDER BY ${order} LIMIT ?`
            : `SELECT ${select} FROM ${quoteIdent(table)}${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`;
        const bindings = hasRowid
            ? [...params, limitParam]
            : [...params, limitParam, cursor ?? 0];
        let raw;
        try {
            raw = db().prepare(sql).all(...bindings);
        }
        catch (error) {
            throw new DbBrowseError('db-query-failed', messageOf(error));
        }
        const visible = raw.slice(0, limit);
        const rowsOut = visible.map((row) => (columns.map((column) => cellValue(row[column.name]))));
        let nextCursor = null;
        if (raw.length > limit) {
            nextCursor = hasRowid
                ? `rid:${numberish(visible[visible.length - 1]?.['__cursor'])}`
                : `o:${(cursor ?? 0) + limit}`;
        }
        let total = null;
        try {
            const filterWhere = filters.length === 0 ? '' : ` WHERE ${filters.join(' AND ')}`;
            const row = db().prepare(`SELECT COUNT(*) AS n FROM ${quoteIdent(table)}${filterWhere}`).get(...filterParams);
            total = numberish(row?.['n']);
        }
        catch {
        }
        return {
            table,
            columns,
            rows: rowsOut,
            total,
            hasMore: nextCursor !== null,
            nextCursor,
            elapsedMs: Date.now() - started,
            q,
            col: requestedCol,
        };
    };
    const search = async (query, groupLimit) => {
        const started = Date.now();
        const q = query.trim().slice(0, MAX_QUERY);
        const degraded = [];
        if (q === '') {
            return { q, groups: [], partial: false, capped: false, scannedTables: 0, totalTables: 0, elapsedMs: 0, degraded };
        }
        const candidates = listTables()
            .filter((row) => groupOf(row.name, row.type) !== 'shadow')
            .sort((a, b) => {
            const ai = SEARCH_PRIORITY.indexOf(a.name);
            const bi = SEARCH_PRIORITY.indexOf(b.name);
            return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.name.localeCompare(b.name);
        });
        const maxGroups = Number.isFinite(groupLimit)
            ? Math.min(MAX_GROUPS, Math.max(1, Math.floor(groupLimit)))
            : 40;
        const deadline = Date.now() + SEARCH_BUDGET_MS;
        const groups = [];
        let scannedTables = 0;
        const totalTables = candidates.length;
        let partial = false;
        let capped = false;
        for (const row of candidates) {
            let columns;
            try {
                columns = columnsOf(row.name);
            }
            catch (error) {
                degraded.push(`${row.name}.columns:${messageOf(error)}`);
                continue;
            }
            const searchable = searchableOf(row.name, columns);
            if (searchable.length === 0) {
                scannedTables += 1;
                await yieldNow();
                continue;
            }
            if (Date.now() > deadline) {
                partial = true;
                break;
            }
            if (groups.length >= maxGroups) {
                capped = true;
                break;
            }
            for (const column of searchable) {
                try {
                    const pattern = likePattern(q);
                    const hits = db().prepare(`SELECT ${quoteIdent(column)} AS "__v" FROM ${quoteIdent(row.name)} WHERE ${quoteIdent(column)} LIKE ? ESCAPE '\\' LIMIT ${HITS_PER_COLUMN + 1}`).all(pattern);
                    if (hits.length === 0)
                        continue;
                    const values = hits
                        .map((hit) => (typeof hit['__v'] === 'string' ? hit['__v'] : String(hit['__v'] ?? '')))
                        .filter((value) => value !== '');
                    if (values.length === 0)
                        continue;
                    groups.push({
                        table: row.name,
                        group: groupOf(row.name, row.type),
                        column,
                        hits: values.slice(0, HITS_PER_COLUMN).map((value) => ({ snippet: snippetOf(value, q) })),
                        more: values.length > HITS_PER_COLUMN,
                    });
                    if (groups.length >= maxGroups) {
                        capped = true;
                        break;
                    }
                }
                catch (error) {
                    degraded.push(`${row.name}.${column}:${messageOf(error)}`);
                }
            }
            scannedTables += 1;
            if (capped)
                break;
            await yieldNow();
        }
        return {
            q,
            groups,
            partial,
            capped,
            scannedTables,
            totalTables,
            elapsedMs: Date.now() - started,
            degraded,
        };
    };
    return { tables, rows, search };
}
export function defaultBrowseLimit(raw) {
    if (raw === undefined || !Number.isFinite(raw))
        return DEFAULT_LIMIT;
    return Math.min(MAX_LIMIT, Math.max(1, Math.floor(raw)));
}
