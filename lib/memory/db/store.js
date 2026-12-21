import { vectorRowsOf } from './records_vector.js';
import { scopeOf } from '../../core/scope.js';
import { writeRecordFts } from './record_fts.js';
import { createRecordSearch } from './search.js';
import { drainOutbox, enqueueOutbox, ensureIndexOutbox, outboxStatus, } from './index_outbox.js';
import { removeRecord, removeRecordsNotIn } from './outbox_remove.js';
import { drainAfterWrite, drainOutboxInBackground } from './outbox_drain.js';
import { ensureChunkTable, syncChunkFtsMap } from './chunk_store.js';
import { personOfScope } from '../../core/identity.js';
import { bumpRecordRev } from './records_rev.js';
import { bumpObjectKeywordRev, hasObjectKeyword } from './object_rev.js';
import { NO_FTS_RECORD_KINDS } from '../record_kinds.js';
import { ensureSummaryCuesTable, ensureSummaryKeysTable, searchSummaryCues, searchSummaryKeys, writeSummaryCues, writeSummaryKeys, } from '../summary_keys.js';
const REFERENCE_KEYS = new Set(['id', 'basedOn', 'repeatOf', 'supersededBy', 'rid', 'at']);
const ISO_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const NO_FTS_KINDS = [...NO_FTS_RECORD_KINDS];
const NO_FTS_IN = NO_FTS_KINDS.map(() => '?').join(', ');
export function textOf(value, depth = 0) {
    if (depth > 4)
        return '';
    if (typeof value === 'string')
        return ISO_STAMP.test(value) ? '' : value;
    if (typeof value === 'number' || typeof value === 'boolean')
        return String(value);
    if (Array.isArray(value)) {
        return value.map((item) => textOf(item, depth + 1)).join(' ');
    }
    if (value !== null && typeof value === 'object') {
        const parts = [];
        for (const [key, item] of Object.entries(value)) {
            if (REFERENCE_KEYS.has(key))
                continue;
            parts.push(textOf(item, depth + 1));
        }
        return parts.join(' ');
    }
    return '';
}
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 500;
function clampLimit(raw, fallback) {
    if (raw === undefined || !Number.isFinite(raw))
        return fallback;
    return Math.max(1, Math.min(MAX_LIMIT, Math.round(raw)));
}
function numberish(raw) {
    if (typeof raw === 'number')
        return raw;
    if (typeof raw === 'bigint')
        return Number(raw);
    return 0;
}
function textish(raw) {
    return typeof raw === 'string' ? raw : '';
}
function parseBody(raw) {
    if (typeof raw !== 'string')
        return undefined;
    try {
        return JSON.parse(raw);
    }
    catch {
        return undefined;
    }
}
export function createRecordsDb(initial, options = {}) {
    const handle = initial;
    const layersHandle = options.layers ?? handle;
    ensureIndexOutbox(handle.db);
    ensureSummaryKeysTable(handle.db);
    ensureSummaryCuesTable(handle.db);
    ensureChunkTable(layersHandle.db);
    syncChunkFtsMap(layersHandle.db);
    if (options.deferDrain !== true)
        drainOutbox(handle, 200, layersHandle);
    const conn = () => handle.db;
    const statements = new Map();
    const prepare = (sql) => {
        const cached = statements.get(sql);
        if (cached !== undefined)
            return cached;
        const fresh = conn().prepare(sql);
        statements.set(sql, fresh);
        return fresh;
    };
    const upsert = () => prepare(`INSERT INTO records (kind, id, at, body, scope, person_id) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(kind, id) DO UPDATE SET at = excluded.at, body = excluded.body, scope = excluded.scope, person_id = excluded.person_id
       RETURNING rid`);
    const selectRid = () => prepare('SELECT rid FROM records WHERE kind = ? AND id = ?');
    const selectPrior = () => prepare('SELECT conversation_id, scope FROM records WHERE kind = ? AND id = ?');
    const writeOne = (input) => {
        const body = JSON.stringify(input.body ?? null);
        const text = input.text ?? textOf(input.body);
        const scope = scopeOf(input.scope);
        const personId = (options.personOf ?? personOfScope)(scope);
        const prior = selectPrior().get(input.kind, input.id);
        const priorConversation = typeof prior?.['conversation_id'] === 'string' ? prior['conversation_id'] : '';
        const row = upsert().get(input.kind, input.id, input.at, body, scope, personId);
        const rid = numberish(row?.['rid']);
        if (rid === 0)
            return;
        if (input.skipBodyFts !== true) {
            writeRecordFts(conn(), rid, text);
        }
        if (input.keys !== undefined || input.keyParts !== undefined) {
            writeSummaryKeys(conn(), {
                kind: input.kind,
                id: input.id,
                at: input.at,
                keys: input.keys ?? [],
                ...(input.keyParts === undefined ? {} : { parts: input.keyParts }),
            });
        }
        if (input.cueParts !== undefined) {
            writeSummaryCues(conn(), { kind: input.kind, id: input.id, at: input.at, parts: input.cueParts });
        }
        if (input.skipLayers !== true) {
            bumpRecordRev(conn(), input.kind);
            if (hasObjectKeyword(body))
                bumpObjectKeywordRev(conn());
            enqueueOutbox(conn(), {
                kind: input.kind,
                recordId: input.id,
                op: 'upsert',
                at: input.at,
                conversationId: priorConversation,
                scope,
            });
        }
    };
    const transaction = (work) => {
        let result;
        handle.transact(() => {
            result = work();
        });
        return result;
    };
    const putMany = (inputs) => {
        if (inputs.length === 0)
            return 0;
        transaction(() => {
            for (const input of inputs)
                writeOne(input);
        });
        drainAfterWrite(handle, layersHandle);
        return inputs.length;
    };
    const ids = (kind, scope) => {
        const rows = scope === undefined
            ? prepare('SELECT id FROM records WHERE kind = ?').all(kind)
            : prepare('SELECT id FROM records WHERE kind = ? AND scope = ?').all(kind, scope);
        const out = [];
        for (const row of rows) {
            const id = row['id'];
            if (typeof id === 'string')
                out.push(id);
        }
        return out;
    };
    const search = createRecordSearch({ prepare, parse: parseBody, clampLimit });
    return {
        put(input) {
            transaction(() => writeOne(input));
            drainAfterWrite(handle, layersHandle);
        },
        putMany,
        get(kind, id) {
            const row = prepare('SELECT body FROM records WHERE kind = ? AND id = ?').get(kind, id);
            return parseBody(row?.['body']);
        },
        ids,
        rowId(kind, id) {
            const row = selectRid().get(kind, id);
            const rid = numberish(row?.['rid']);
            return rid === 0 ? undefined : rid;
        },
        transact(work) {
            transaction(work);
        },
        list(kind, options = {}) {
            const limit = options.all === true ? 2_147_483_647 : clampLimit(options.limit, DEFAULT_LIMIT);
            const clauses = ['kind = ?'];
            const params = [kind];
            if (options.scope !== undefined && options.scope !== '') {
                clauses.push('scope = ?');
                params.push(options.scope);
            }
            if (options.since !== undefined && options.since !== '') {
                clauses.push('at >= ?');
                params.push(options.since);
            }
            if (options.until !== undefined && options.until !== '') {
                clauses.push('at <= ?');
                params.push(options.until);
            }
            const order = options.oldest === true ? 'ASC' : 'DESC';
            const offset = Math.max(0, Math.floor(options.offset ?? 0));
            const sql = `SELECT body FROM records WHERE ${clauses.join(' AND ')} ORDER BY at ${order}, rid ${order} LIMIT ? OFFSET ?`;
            const rows = prepare(sql).all(...params, limit, offset);
            const out = [];
            for (const row of rows) {
                const parsed = parseBody(row['body']);
                if (parsed !== undefined)
                    out.push(parsed);
            }
            return out;
        },
        count(kind, scope) {
            const row = scope === undefined || scope === ''
                ? prepare('SELECT count(*) AS c FROM records WHERE kind = ?').get(kind)
                : prepare('SELECT count(*) AS c FROM records WHERE kind = ? AND scope = ?').get(kind, scope);
            return numberish(row?.['c']);
        },
        search,
        searchKeys(query, limit) {
            return searchSummaryKeys(conn(), query, limit);
        },
        searchCues(query, limit) {
            return searchSummaryCues(conn(), query, limit);
        },
        remove(kind, id) {
            const removed = removeRecord(handle, kind, id);
            if (removed)
                drainAfterWrite(handle, layersHandle);
            return removed;
        },
        removeNotIn(kind, ids) {
            const total = removeRecordsNotIn(handle, kind, ids);
            drainAfterWrite(handle, layersHandle);
            return total;
        },
        kinds() {
            const rows = prepare(`SELECT kind, count(*) AS c, min(at) AS first_at, max(at) AS last_at
         FROM records WHERE kind NOT IN (${NO_FTS_IN}) GROUP BY kind ORDER BY c DESC`).all(...NO_FTS_KINDS);
            return rows.map((row) => ({
                kind: textish(row['kind']),
                count: numberish(row['c']),
                firstAt: textish(row['first_at']),
                lastAt: textish(row['last_at']),
            }));
        },
        vectorRows: () => vectorRowsOf(handle.db, { textOf, parseBody }),
        stats() {
            const row = prepare(`SELECT count(*) AS c FROM records WHERE kind NOT IN (${NO_FTS_IN})`).get(...NO_FTS_KINDS);
            const indexed = prepare('SELECT count(*) AS c FROM records_fts').get();
            return {
                records: numberish(row?.['c']),
                indexed: numberish(indexed?.['c']),
                bytes: handle.stats().bytes,
            };
        },
        outbox() {
            return outboxStatus(conn());
        },
        drainPending() {
            drainOutboxInBackground(handle, {}, layersHandle);
        },
        query(sql, params = []) {
            return prepare(sql).all(...params);
        },
        close() {
            statements.clear();
            handle.close();
        },
        reopen() {
            statements.clear();
            if (!handle.reopen())
                return false;
            return true;
        },
    };
}
