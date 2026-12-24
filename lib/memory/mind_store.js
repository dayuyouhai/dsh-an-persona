function rowOf(entry) {
    return [
        entry.id,
        entry.kind,
        entry.text,
        entry.why,
        entry.weight,
        entry.hits,
        entry.firstAt,
        entry.lastAt,
        entry.spokenAt ?? null,
        entry.lookedAt ?? null,
        entry.mentionCount,
        entry.supersededBy ?? null,
        entry.seed ?? null,
        entry.grounded === undefined ? null : entry.grounded ? 1 : 0,
        entry.settledAt ?? null,
        entry.clusterId ?? null,
        entry.derivedFrom ?? null,
        entry.usedAt ?? null,
        entry.hitDays === undefined || entry.hitDays.length === 0 ? null : JSON.stringify(entry.hitDays),
        entry.evidenceKey ?? null,
        entry.counter ?? null,
        entry.openQuestions === undefined || entry.openQuestions.length === 0 ? null : JSON.stringify(entry.openQuestions),
    ];
}
function jsonList(value) {
    if (typeof value !== 'string' || value === '')
        return [];
    try {
        const data = JSON.parse(value);
        if (!Array.isArray(data))
            return [];
        return data.filter((item) => typeof item === 'string' && item !== '');
    }
    catch {
        return [];
    }
}
function text(value) {
    return typeof value === 'string' ? value : '';
}
function numeric(value, fallback = 0) {
    if (typeof value === 'number' && Number.isFinite(value))
        return value;
    if (typeof value === 'bigint')
        return Number(value);
    return fallback;
}
function entryOf(row) {
    const spokenAt = text(row['spoken_at']);
    const lookedAt = text(row['looked_at']);
    const supersededBy = text(row['superseded_by']);
    const seed = text(row['seed']);
    const grounded = row['grounded'];
    const settledAt = text(row['settled_at']);
    const clusterId = text(row['cluster_id']);
    const derivedFrom = text(row['derived_from']);
    const usedAt = text(row['used_at']);
    const evidenceKey = text(row['evidence_key']);
    const counter = text(row['counter']);
    const hitDays = jsonList(row['hit_days']);
    const openQuestions = jsonList(row['open_questions']);
    return {
        id: text(row['id']),
        kind: text(row['kind']),
        text: text(row['text']),
        why: text(row['why']),
        basedOn: [],
        weight: numeric(row['weight'], 3),
        hits: numeric(row['hits'], 0),
        firstAt: text(row['first_at']),
        lastAt: text(row['last_at']),
        ...(spokenAt === '' ? {} : { spokenAt }),
        ...(lookedAt === '' ? {} : { lookedAt }),
        mentionCount: numeric(row['mention_count'], 0),
        ...(supersededBy === '' ? {} : { supersededBy }),
        ...(seed === '' ? {} : { seed }),
        ...(grounded === null || grounded === undefined ? {} : { grounded: grounded === 1 }),
        ...(settledAt === '' ? {} : { settledAt }),
        ...(clusterId === '' ? {} : { clusterId }),
        ...(derivedFrom === '' ? {} : { derivedFrom }),
        ...(usedAt === '' ? {} : { usedAt }),
        ...(hitDays.length === 0 ? {} : { hitDays }),
        ...(evidenceKey === '' ? {} : { evidenceKey }),
        ...(counter === '' ? {} : { counter }),
        ...(openQuestions.length === 0 ? {} : { openQuestions }),
    };
}
function emptyStore() {
    return {
        all: () => [],
        save: () => { },
        search: () => [],
        count: () => 0,
    };
}
export function createMindStore(handle) {
    if (handle === undefined)
        return emptyStore();
    const conn = () => handle.db;
    const readAll = () => {
        const rows = conn().prepare('SELECT * FROM mind ORDER BY last_at DESC, id').all();
        if (rows.length === 0)
            return [];
        const sources = new Map();
        for (const row of conn().prepare('SELECT mind_id, event_id FROM mind_sources').all()) {
            const id = text(row['mind_id']);
            const event = text(row['event_id']);
            if (id === '' || event === '')
                continue;
            const held = sources.get(id);
            if (held === undefined)
                sources.set(id, [event]);
            else
                held.push(event);
        }
        return rows.map((row) => {
            const entry = entryOf(row);
            entry.basedOn = sources.get(entry.id) ?? [];
            return entry;
        });
    };
    const writeAll = (entries) => {
        handle.transact(() => {
            const keep = new Set(entries.map((entry) => entry.id));
            const existing = conn().prepare('SELECT id FROM mind').all();
            for (const row of existing) {
                const id = text(row['id']);
                if (id === '' || keep.has(id))
                    continue;
                conn().prepare('DELETE FROM mind_sources WHERE mind_id = ?').run(id);
                conn().prepare('DELETE FROM mind WHERE id = ?').run(id);
            }
            const upsert = conn().prepare(`INSERT INTO mind (id, kind, text, why, weight, hits, first_at, last_at,
                           spoken_at, looked_at, mention_count, superseded_by, seed, grounded,
                           settled_at, cluster_id, derived_from, used_at,
                           hit_days, evidence_key, counter, open_questions)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           kind = excluded.kind, text = excluded.text, why = excluded.why,
           weight = excluded.weight, hits = excluded.hits,
           first_at = excluded.first_at, last_at = excluded.last_at,
           spoken_at = excluded.spoken_at, looked_at = excluded.looked_at,
           mention_count = excluded.mention_count, superseded_by = excluded.superseded_by,
           seed = excluded.seed, grounded = excluded.grounded,
           settled_at = excluded.settled_at,
           cluster_id = excluded.cluster_id, derived_from = excluded.derived_from,
           used_at = excluded.used_at,
           hit_days = excluded.hit_days, evidence_key = excluded.evidence_key,
           counter = excluded.counter, open_questions = excluded.open_questions`);
            const clearSources = conn().prepare('DELETE FROM mind_sources WHERE mind_id = ?');
            const addSource = conn().prepare('INSERT OR IGNORE INTO mind_sources (mind_id, event_id) VALUES (?, ?)');
            for (const entry of entries) {
                upsert.run(...rowOf(entry));
                clearSources.run(entry.id);
                for (const eventId of entry.basedOn)
                    addSource.run(entry.id, eventId);
            }
        });
    };
    return {
        all: readAll,
        save(entries) {
            writeAll(entries);
        },
        search(query, limit) {
            const trimmed = query.trim();
            if (trimmed === '' || limit <= 0)
                return [];
            const like = `%${trimmed.replace(/[%_]/g, (mark) => `\\${mark}`)}%`;
            const rows = conn()
                .prepare(`SELECT * FROM mind WHERE (text LIKE ? ESCAPE '\\' OR why LIKE ? ESCAPE '\\')
           ORDER BY last_at DESC LIMIT ?`)
                .all(like, like, limit);
            return rows.map(entryOf);
        },
        count() {
            const row = conn().prepare('SELECT count(*) AS c FROM mind').get();
            return numeric(row?.['c'], 0);
        },
    };
}
