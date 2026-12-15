import { randomUUID } from 'node:crypto';
import { LEARN_TOPIC_POLICY } from '../core/learn_topic.js';
import { learnText } from './vector/entries.js';
export const KNOWLEDGE_KIND = 'learn';
export const MAX_LIST = 200;
function newId(at) {
    return `learn-${Date.parse(at).toString(36)}-${randomUUID().slice(0, 8)}`;
}
function kindOf(value) {
    return value === 'digest' ? 'digest' : 'entry';
}
function textOf(value, max, keepLines = false) {
    const raw = (value ?? '').replace(/\r\n?/gu, '\n');
    const text = keepLines
        ? raw.split('\n').map((line) => line.replace(/[ \t]+/gu, ' ').trim()).join('\n').replace(/\n{3,}/gu, '\n\n').trim()
        : raw.replace(/\s+/gu, ' ').trim();
    return text === '' ? undefined : text.slice(0, max);
}
function tagsOf(value, max = 4) {
    if (!Array.isArray(value))
        return [];
    const out = [];
    for (const item of value) {
        if (typeof item !== 'string')
            continue;
        const tag = item.replace(/\s+/gu, '').trim().slice(0, 12);
        if (tag === '' || out.includes(tag))
            continue;
        out.push(tag);
        if (out.length >= max)
            break;
    }
    return out;
}
function clean(draft) {
    const kind = kindOf(draft.kind);
    const sideMax = kind === 'digest' ? LEARN_TOPIC_POLICY.digestSideMax : 400;
    const contentMax = kind === 'digest' ? LEARN_TOPIC_POLICY.digestContentMax : 800;
    const insight = textOf(draft.insight, sideMax);
    const idea = textOf(draft.idea, sideMax);
    const usage = textOf(draft.usage, sideMax);
    const refs = Array.isArray(draft.sourceRefs)
        ? [...new Set(draft.sourceRefs.filter((ref) => typeof ref === 'string' && ref.trim() !== ''))].slice(0, 200)
        : undefined;
    return {
        title: textOf(draft.title, 60) ?? '一条学问',
        content: textOf(draft.content, contentMax, kind === 'digest') ?? '',
        ...(insight === undefined ? {} : { insight }),
        ...(idea === undefined ? {} : { idea }),
        ...(usage === undefined ? {} : { usage }),
        tags: tagsOf(draft.tags),
        kind,
        ...(draft.seriesId === undefined ? {} : { seriesId: draft.seriesId.trim().slice(0, 80) }),
        ...(draft.seriesLabel === undefined ? {} : { seriesLabel: draft.seriesLabel.trim().slice(0, 40) }),
        ...(draft.topicId === undefined ? {} : { topicId: draft.topicId.trim().slice(0, 80) }),
        ...(draft.topicLabel === undefined ? {} : { topicLabel: draft.topicLabel.trim().slice(0, 40) }),
        ...(draft.domain === undefined ? {} : { domain: draft.domain.trim().slice(0, 20) }),
        ...(draft.sourceMissing === true ? { sourceMissing: true } : {}),
        ...(refs === undefined || refs.length === 0 ? {} : { sourceRefs: refs }),
    };
}
export function createKnowledgeStore(db) {
    if (db === undefined) {
        return {
            put: () => undefined,
            list: () => [],
            scan: () => [],
            get: () => undefined,
            search: () => [],
            count: () => 0,
            remove: () => false,
            applyMerge: () => undefined,
            setTopic: () => 0,
            applyDigest: () => undefined,
        };
    }
    const active = (entry) => (entry.supersededBy ?? '').trim() === '' && (entry.droppedAt ?? '').trim() === '';
    const fieldsOf = (entry, input) => {
        const kind = kindOf(entry.kind);
        const sideMax = kind === 'digest' ? LEARN_TOPIC_POLICY.digestSideMax : 400;
        const contentMax = kind === 'digest' ? LEARN_TOPIC_POLICY.digestContentMax : 800;
        const title = textOf(input.title, 60);
        const content = textOf(input.content, contentMax, kind === 'digest');
        const insight = textOf(input.insight, sideMax);
        const idea = textOf(input.idea, sideMax);
        const usage = textOf(input.usage, sideMax);
        const tags = input.tags === undefined ? undefined : tagsOf(input.tags);
        return {
            ...entry,
            ...(title === undefined ? {} : { title }),
            ...(content === undefined ? {} : { content }),
            ...(insight === undefined ? {} : { insight }),
            ...(idea === undefined ? {} : { idea }),
            ...(usage === undefined ? {} : { usage }),
            ...(tags === undefined ? {} : { tags }),
            mergeBatchId: input.batchId,
            mergedAt: input.at,
            mergeNote: input.note.slice(0, 300),
        };
    };
    const write = (entry) => {
        db.put({ kind: KNOWLEDGE_KIND, id: entry.id, at: entry.at, body: entry, text: learnText(entry) });
    };
    const store = {
        put(input) {
            const at = input.at ?? new Date().toISOString();
            const body = clean(input);
            const entry = {
                id: newId(at),
                at,
                ...body,
                source: input.source,
                ...(input.focus === undefined || input.focus.trim() === '' ? {} : { focus: input.focus.trim().slice(0, 200) }),
                ...(input.distilledBy === undefined ? {} : { distilledBy: input.distilledBy }),
            };
            db.put({ kind: KNOWLEDGE_KIND, id: entry.id, at: entry.at, body: entry, text: learnText(entry) });
            return entry;
        },
        list(limit = MAX_LIST) {
            const want = Math.max(1, Math.min(MAX_LIST, Math.trunc(limit)));
            const rows = db.list(KNOWLEDGE_KIND, { limit: Math.min(500, want + 200), oldest: false });
            return rows.filter(active).slice(0, want);
        },
        scan(limit = 20000) {
            const want = Math.max(1, Math.min(20000, Math.trunc(limit)));
            return db.list(KNOWLEDGE_KIND, { all: true })
                .filter(active)
                .slice(0, want);
        },
        get(id) {
            if (id.trim() === '')
                return undefined;
            return db.get(KNOWLEDGE_KIND, id);
        },
        search(query, limit = 20) {
            const trimmed = query.trim();
            if (trimmed === '')
                return store.list(limit);
            const want = Math.max(1, Math.min(MAX_LIST, Math.trunc(limit)));
            return db.search(KNOWLEDGE_KIND, trimmed, { limit: Math.min(500, want + 100) })
                .filter((entry) => active(entry) && entry.sourceMissing !== true)
                .slice(0, want);
        },
        count() {
            try {
                const row = db.query(`SELECT count(*) AS c FROM records
           WHERE kind = ?
             AND json_extract(body, '$.supersededBy') IS NULL
             AND json_extract(body, '$.droppedAt') IS NULL`, [KNOWLEDGE_KIND])[0];
                return Number(row?.c ?? 0);
            }
            catch {
                return db.list(KNOWLEDGE_KIND, { all: true }).filter(active).length;
            }
        },
        remove(id) {
            return db.remove(KNOWLEDGE_KIND, id);
        },
        applyMerge(input) {
            const refs = [...new Set(input.refs.filter((ref) => ref.trim() !== ''))];
            if (refs.length < 2)
                return undefined;
            const entries = refs.map((ref) => db.get(KNOWLEDGE_KIND, ref));
            if (entries.some((entry) => entry === undefined))
                return undefined;
            const rows = entries;
            const targetId = input.keep.trim();
            if (targetId === '' || !refs.includes(targetId))
                return undefined;
            const target = db.get(KNOWLEDGE_KIND, targetId);
            if (target === undefined || !active(target))
                return undefined;
            const audit = {
                batchId: input.batchId,
                at: input.at,
                decision: 'keep',
                refs,
                keep: targetId,
                note: input.note.slice(0, 300),
            };
            db.transact(() => {
                write(fieldsOf(target, input));
                for (const entry of rows) {
                    if (entry.id === targetId)
                        continue;
                    write({
                        ...entry,
                        supersededBy: targetId,
                        mergeBatchId: input.batchId,
                        mergedAt: input.at,
                        mergeNote: input.note.slice(0, 300),
                    });
                }
            });
            return audit;
        },
        setTopic(ids, topic) {
            const refs = [...new Set(ids.map((id) => id.trim()).filter((id) => id !== ''))];
            if (refs.length === 0)
                return 0;
            const rows = refs
                .map((id) => db.get(KNOWLEDGE_KIND, id))
                .filter((entry) => entry !== undefined && active(entry));
            if (rows.length === 0)
                return 0;
            const topicTags = tagsOf(topic.tags);
            db.transact(() => {
                for (const entry of rows) {
                    write({
                        ...entry,
                        topicId: topic.topicId.slice(0, 80),
                        topicLabel: topic.topicLabel.slice(0, 40),
                        seriesId: topic.seriesId.slice(0, 80),
                        seriesLabel: topic.seriesLabel.slice(0, 40),
                        domain: topic.domain.slice(0, 20),
                        tags: tagsOf([...topicTags, ...(entry.tags ?? [])]),
                    });
                }
            });
            return rows.length;
        },
        applyDigest(input) {
            const refs = [...new Set(input.refs.map((ref) => ref.trim()).filter((ref) => ref !== ''))];
            if (refs.length === 0)
                return undefined;
            const rows = refs
                .map((ref) => db.get(KNOWLEDGE_KIND, ref))
                .filter((entry) => entry !== undefined && active(entry));
            if (rows.length === 0)
                return undefined;
            const at = input.at;
            const body = clean({ ...input.digest, kind: 'digest' });
            const entry = {
                id: newId(at),
                at,
                ...body,
                source: input.digest.source,
                ...(input.digest.focus === undefined || input.digest.focus.trim() === ''
                    ? {}
                    : { focus: input.digest.focus.trim().slice(0, 200) }),
                ...(input.digest.distilledBy === undefined ? {} : { distilledBy: input.digest.distilledBy }),
                sourceRefs: rows.map((row) => row.id),
            };
            db.transact(() => {
                write(entry);
                for (const row of rows) {
                    write({
                        ...row,
                        supersededBy: entry.id,
                        mergeBatchId: input.batchId,
                        mergedAt: at,
                        mergeNote: input.note.slice(0, 300),
                    });
                }
            });
            return entry;
        },
    };
    return store;
}
