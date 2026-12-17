import { OWNER_SCOPE } from '../core/scope.js';
import { ensureRecallSampleTable } from './db/recall_label_ddl.js';
import { queryHashOf } from './retrieval_trace.js';
export const SAMPLE_LIMIT_LIVE = 200;
export const SAMPLE_LIMIT_BACKFILL = 100;
export const SAMPLE_LIMIT = 300;
export function roleOfSample(value) {
    return value === 'persona' ? 'persona' : value === 'user' ? 'user' : 'unknown';
}
export function buildRecallSample(input) {
    const query = input.query.trim();
    if (query === '')
        return undefined;
    const recalled = input.evidence.items.filter((item) => item.ambient !== true).length;
    if (recalled > 2)
        return undefined;
    const candidates = [];
    for (const item of input.evidence.items) {
        const raw = item.raw;
        if (raw.kind === 'chat' && raw.id.trim() !== '') {
            candidates.push({ id: raw.id.trim() });
        }
        else if (raw.kind === 'summary' && Array.isArray(raw.children)) {
            for (const child of raw.children) {
                if (child.kind === 'chat' && child.id.trim() !== '')
                    candidates.push({ id: child.id.trim(), child });
            }
        }
    }
    const looked = new Set();
    const options = [];
    for (const candidate of candidates) {
        if (looked.has(candidate.id))
            continue;
        looked.add(candidate.id);
        const row = input.chatById?.(candidate.id);
        const text = (row?.text ?? candidate.child?.text ?? '').trim();
        if (text === '')
            continue;
        const at = row?.at ?? candidate.child?.at ?? '';
        const role = roleOfSample(row?.role ?? candidate.child?.role);
        options.push({ key: `c:${candidate.id}`, text, at, role });
        if (options.length >= 5)
            break;
    }
    if (options.length < 2)
        return undefined;
    const queryHash = queryHashOf(query);
    return {
        id: `${queryHash}:${input.at}`,
        at: input.at,
        query,
        queryHash,
        scope: OWNER_SCOPE,
        origin: 'live',
        createdAt: (input.now?.() ?? new Date()).toISOString(),
        recalled,
        options,
    };
}
function parseOptions(raw) {
    if (Array.isArray(raw)) {
        const out = [];
        for (const item of raw) {
            if (typeof item !== 'object' || item === null)
                continue;
            const row = item;
            if (typeof row['key'] !== 'string' || typeof row['text'] !== 'string')
                continue;
            out.push({
                key: row['key'],
                text: row['text'],
                at: typeof row['at'] === 'string' ? row['at'] : '',
                role: roleOfSample(row['role']),
            });
        }
        return out;
    }
    if (typeof raw !== 'string' || raw.trim() === '')
        return [];
    try {
        return parseOptions(JSON.parse(raw));
    }
    catch {
        return [];
    }
}
export function createRecallSampleStore(handle) {
    ensureRecallSampleTable(handle.db);
    return {
        add(sample) {
            const origin = sample.origin === 'backfill' ? 'backfill' : 'live';
            const createdAt = sample.createdAt || sample.at || new Date().toISOString();
            const result = handle.db.prepare(`INSERT INTO recall_samples (id, at, query, query_hash, scope, recalled, options_json, origin, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`).run(sample.id, sample.at, sample.query, sample.queryHash, sample.scope, sample.recalled, JSON.stringify(sample.options), origin, createdAt);
            const inserted = Number(result.changes) > 0;
            if (inserted) {
                const limit = origin === 'backfill' ? SAMPLE_LIMIT_BACKFILL : SAMPLE_LIMIT_LIVE;
                handle.db.prepare(`DELETE FROM recall_samples WHERE origin = ? AND id NOT IN (
             SELECT id FROM recall_samples WHERE origin = ? ORDER BY created_at DESC, id DESC LIMIT ?
           )`).run(origin, origin, limit);
            }
            return inserted;
        },
        list(limit = SAMPLE_LIMIT) {
            const size = Math.max(1, Math.min(SAMPLE_LIMIT, Math.floor(limit)));
            const rows = handle.db.prepare(`SELECT id, at, query, query_hash, scope, recalled, options_json, origin, created_at
           FROM recall_samples ORDER BY created_at DESC, id DESC LIMIT ?`).all(size);
            return rows.map((row) => ({
                id: String(row['id'] ?? ''),
                at: String(row['at'] ?? ''),
                query: String(row['query'] ?? ''),
                queryHash: String(row['query_hash'] ?? ''),
                scope: String(row['scope'] ?? ''),
                origin: row['origin'] === 'backfill' ? 'backfill' : 'live',
                createdAt: String(row['created_at'] ?? row['at'] ?? ''),
                recalled: Number(row['recalled'] ?? 0),
                options: parseOptions(row['options_json']),
            }));
        },
        count() {
            const row = handle.db.prepare('SELECT count(*) AS c FROM recall_samples').get();
            return Number(row?.['c'] ?? 0);
        },
    };
}
