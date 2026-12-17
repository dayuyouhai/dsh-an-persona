import { SELF_FACT_KEYS, SELF_FACT_LABELS } from './fact_labels.js';
const SOURCE_RANK = {
    searched: 0,
    said: 1,
    confirmed: 2,
};
const SELF_FACT_SET = new Set(SELF_FACT_KEYS);
const KIND = 'subjective';
const MAX_VALUE = 500;
const MAX_BASED_ON = 20;
const SEARCH_LIMIT = 500;
const KEY_EXPR = "json_extract(body, '$.key')";
function clamp01(value) {
    if (!Number.isFinite(value))
        return 0;
    return Math.min(1, Math.max(0, value));
}
function labelOf(key) {
    return SELF_FACT_SET.has(key) ? SELF_FACT_LABELS[key] : undefined;
}
const BARE = /[\s「」『』“”‘’"'（）()《》〈〉、，,。.：:；;！!？?—－～~·…\-]/g;
function bare(text) {
    return text.replace(BARE, '');
}
function grounded(db, value, basedOn) {
    const wanted = value
        .split(/[。！？!?；;\n]+|——|--/)
        .map(bare)
        .filter((part) => part.length >= 2);
    if (wanted.length === 0)
        return false;
    const corpus = basedOn
        .filter((id) => id !== '')
        .flatMap((id) => db.query('SELECT body FROM records WHERE id = ? LIMIT 4', [id]))
        .map((row) => (typeof row.body === 'string' ? bare(row.body) : ''))
        .join('\n');
    if (corpus === '')
        return false;
    return wanted.every((part) => corpus.includes(part));
}
function parseRecord(raw) {
    if (typeof raw !== 'string')
        return undefined;
    try {
        const parsed = JSON.parse(raw);
        if (typeof parsed.key !== 'string' || typeof parsed.value !== 'string')
            return undefined;
        return {
            id: typeof parsed.id === 'string' ? parsed.id : '',
            key: parsed.key,
            value: parsed.value,
            confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0,
            at: typeof parsed.at === 'string' ? parsed.at : '',
            basedOn: Array.isArray(parsed.basedOn) ? parsed.basedOn.filter((id) => typeof id === 'string') : [],
            ...(parsed.source === 'confirmed' || parsed.source === 'said' || parsed.source === 'searched'
                ? { source: parsed.source }
                : {}),
            ...(typeof parsed.label === 'string' && parsed.label !== '' ? { label: parsed.label } : {}),
        };
    }
    catch {
        return undefined;
    }
}
function emptyLog(now) {
    return {
        put(input) {
            return {
                id: '',
                key: input.key,
                value: input.value.slice(0, MAX_VALUE),
                confidence: clamp01(input.confidence),
                at: now().toISOString(),
                basedOn: [...(input.basedOn ?? [])].slice(0, MAX_BASED_ON),
            };
        },
        current: () => ({}),
        search: () => [],
        keyCount: () => 0,
    };
}
export function createSubjectiveLog(db, options = {}) {
    const now = options.now ?? (() => new Date());
    if (db === undefined)
        return emptyLog(now);
    const readCurrent = () => {
        const rows = db.query(`SELECT body FROM (
         SELECT body, row_number() OVER (
           PARTITION BY ${KEY_EXPR} ORDER BY at DESC, rid DESC
         ) AS rn
         FROM records WHERE kind = ?
       ) WHERE rn = 1`, [KIND]);
        const latest = {};
        for (const row of rows) {
            const record = parseRecord(row.body);
            if (record !== undefined)
                latest[record.key] = record;
        }
        return latest;
    };
    return {
        put(input) {
            const at = now().toISOString();
            const incoming = input.source ?? 'said';
            const basedOn = [...(input.basedOn ?? [])].slice(0, MAX_BASED_ON);
            if (SELF_FACT_SET.has(input.key)) {
                const existing = readCurrent()[input.key];
                if (existing === undefined && incoming !== 'confirmed') {
                    if (incoming === 'searched')
                        return undefined;
                    if (basedOn.length === 0)
                        return undefined;
                    if (!grounded(db, input.value, basedOn))
                        return undefined;
                }
                if (existing !== undefined && incoming !== 'confirmed' && (existing.source === undefined || SOURCE_RANK[incoming] <= SOURCE_RANK[existing.source])) {
                    const label = existing.label ?? labelOf(input.key);
                    const merged = {
                        ...existing,
                        ...(existing.source === undefined ? { source: incoming } : {}),
                        ...(label === undefined ? {} : { label }),
                        basedOn: [...new Set([...existing.basedOn, ...basedOn])].slice(0, MAX_BASED_ON),
                    };
                    db.put({ kind: KIND, id: merged.id, at: merged.at, body: merged });
                    return merged;
                }
            }
            const label = labelOf(input.key);
            const record = {
                id: `s:${input.key}`,
                key: input.key,
                value: input.value.slice(0, MAX_VALUE),
                confidence: clamp01(input.confidence),
                at,
                basedOn,
                ...(input.source === undefined ? {} : { source: input.source }),
                ...(label === undefined ? {} : { label }),
            };
            db.transact(() => {
                const stale = db.query(`SELECT id FROM records WHERE kind = ? AND ${KEY_EXPR} = ? AND id <> ?`, [KIND, input.key, record.id]);
                for (const row of stale) {
                    if (typeof row.id === 'string' && row.id !== '')
                        db.remove(KIND, row.id);
                }
                db.put({ kind: KIND, id: record.id, at, body: record });
            });
            return record;
        },
        current: readCurrent,
        search(query, limit) {
            if (limit <= 0)
                return [];
            const hits = db.search(KIND, query, {
                limit: Math.min(SEARCH_LIMIT, limit * 4),
            });
            if (hits.length === 0)
                return [];
            const currentIds = new Set(Object.values(readCurrent()).map((record) => record.id));
            return hits.filter((record) => currentIds.has(record.id)).slice(0, limit);
        },
        keyCount() {
            const rows = db.query(`SELECT count(DISTINCT ${KEY_EXPR}) AS c FROM records WHERE kind = ?`, [KIND]);
            const value = rows[0]?.c;
            return typeof value === 'number' ? value : 0;
        },
    };
}
