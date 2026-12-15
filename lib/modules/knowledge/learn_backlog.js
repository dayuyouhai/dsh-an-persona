import { LEARN_TOPIC_POLICY, } from '../../core/learn_topic.js';
import { clusterKnowledge } from '../../memory/learn_cluster.js';
import { markTopicDigest } from './learn_topics.js';
function oldestAt(entries) {
    return entries.reduce((min, entry) => (entry.at < min ? entry.at : min), entries[0]?.at ?? '');
}
function dueOf(topic) {
    if (topic.digestError === undefined)
        return undefined;
    return topic.digestRetryAt ?? topic.updatedAt;
}
function topicItem(topic, entries) {
    const fresh = entries.filter((entry) => entry.kind !== 'digest');
    if (fresh.length === 0)
        return undefined;
    const failed = topic.digestError !== undefined;
    const stopped = topic.status !== 'active';
    const atThreshold = fresh.length >= LEARN_TOPIC_POLICY.digestEvery;
    if (!failed && !(stopped ? entries.length >= 2 : atThreshold))
        return undefined;
    const retryAt = dueOf(topic);
    return {
        key: `topic:${topic.id}`,
        target: {
            id: topic.id,
            label: topic.label,
            question: topic.question,
            seriesId: topic.seriesId,
            seriesLabel: topic.seriesLabel,
            domain: topic.domain,
            tags: topic.tags,
            openQuestions: topic.openQuestions,
            ...(topic.digestId === undefined ? {} : { digestId: topic.digestId }),
        },
        rank: failed ? 0 : stopped ? 1 : 2,
        since: oldestAt(fresh),
        topicId: topic.id,
        ...(failed && retryAt !== undefined ? { notBefore: retryAt } : {}),
    };
}
function groupKeys(entry) {
    const tags = (entry.tags ?? []).map((tag) => tag.trim()).filter((tag) => tag !== '');
    if (tags.length > 0)
        return tags;
    return entry.domain === undefined || entry.domain === '' ? [] : [`域:${entry.domain}`];
}
function orphanItem(root, members, priorIds) {
    const counts = new Map();
    for (const entry of members) {
        for (const tag of (entry.tags ?? []).map((item) => item.trim()).filter((item) => item !== '')) {
            counts.set(tag, (counts.get(tag) ?? 0) + 1);
        }
    }
    const tag = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0]
        ?? (root.startsWith('域:') ? root.slice(2) : '同题');
    const target = {
        id: `orphan:${root}`.slice(0, 80),
        label: `${tag}·零散整理`.slice(0, 40),
        question: `「${tag}」相关的零散学问里，哪些已经站住、哪些还空着？`,
        seriesId: 'series-orphan',
        seriesLabel: '零散整理',
        domain: (members[0]?.domain || tag).slice(0, 20),
        tags: [tag],
        openQuestions: [],
        entryIds: [...members.map((entry) => entry.id), ...priorIds],
    };
    return { key: `orphan:${root}`, target, rank: 3, since: oldestAt(members) };
}
function orphanItems(entries, priorByTopic) {
    const parent = new Map();
    const find = (x) => {
        let cur = x;
        while (parent.get(cur) !== undefined && parent.get(cur) !== cur)
            cur = parent.get(cur);
        return cur;
    };
    const add = (x) => {
        if (!parent.has(x))
            parent.set(x, x);
    };
    const union = (a, b) => {
        const ra = find(a);
        const rb = find(b);
        if (ra !== rb)
            parent.set(ra, rb);
    };
    const entryKeys = new Map();
    for (const entry of entries) {
        const keys = groupKeys(entry);
        keys.forEach(add);
        for (let i = 1; i < keys.length; i += 1)
            union(keys[0], keys[i]);
        entryKeys.set(entry.id, keys);
    }
    const groups = new Map();
    for (const entry of entries) {
        const keys = entryKeys.get(entry.id) ?? [];
        if (keys.length === 0)
            continue;
        const root = find(keys[0]);
        const bucket = groups.get(root);
        if (bucket === undefined)
            groups.set(root, [entry]);
        else
            bucket.push(entry);
    }
    const out = [];
    const grouped = new Set();
    const emit = (root, members) => {
        const prior = priorByTopic.get(`orphan:${root}`.slice(0, 80)) ?? [];
        const priorIds = prior.map((entry) => entry.id);
        if (members.length + priorIds.length < 2)
            return;
        out.push(orphanItem(root, members, priorIds));
        members.forEach((entry) => grouped.add(entry.id));
    };
    for (const [root, members] of groups) {
        if (members.length >= 2)
            emit(root, members);
    }
    const leftovers = entries.filter((entry) => !grouped.has(entry.id));
    if (leftovers.length >= 2) {
        const byId = new Map(leftovers.map((entry) => [entry.id, entry]));
        for (const cluster of clusterKnowledge(leftovers, undefined)) {
            const members = cluster.ids.map((id) => byId.get(id)).filter((entry) => entry !== undefined);
            if (members.length < 2)
                continue;
            const root = `sim:${[...cluster.ids].sort()[0]}`;
            emit(root, members);
        }
    }
    return out;
}
export function collectDigestBacklog(board, knowledge) {
    const entries = knowledge.scan(20000);
    const known = new Set(board.topics.map((topic) => topic.id));
    const byTopic = new Map();
    const orphans = [];
    const priorByTopic = new Map();
    for (const entry of entries) {
        if (entry.kind === 'digest' && entry.topicId !== undefined && entry.topicId.startsWith('orphan:')) {
            const bucket = priorByTopic.get(entry.topicId);
            if (bucket === undefined)
                priorByTopic.set(entry.topicId, [entry]);
            else
                bucket.push(entry);
        }
        if (entry.topicId !== undefined && known.has(entry.topicId)) {
            const bucket = byTopic.get(entry.topicId);
            if (bucket === undefined)
                byTopic.set(entry.topicId, [entry]);
            else
                bucket.push(entry);
            continue;
        }
        if (entry.kind !== 'digest')
            orphans.push(entry);
    }
    const items = [];
    for (const topic of board.topics) {
        const item = topicItem(topic, byTopic.get(topic.id) ?? []);
        if (item !== undefined)
            items.push(item);
    }
    items.push(...orphanItems(orphans, priorByTopic));
    return items.sort((left, right) => left.rank - right.rank || left.since.localeCompare(right.since) || left.key.localeCompare(right.key));
}
export function nextBacklogItem(items, now) {
    return items.find((item) => {
        if (item.notBefore === undefined)
            return true;
        const at = Date.parse(item.notBefore);
        return !Number.isFinite(at) || now >= at;
    });
}
export async function runBacklogDigest(input) {
    const backlog = collectDigestBacklog(input.board, input.knowledge);
    if (backlog.length === 0)
        return { status: 'none' };
    const item = nextBacklogItem(backlog, input.now);
    if (item === undefined)
        return { status: 'deferred', count: backlog.length };
    const result = await input.digest.consolidate(item.target);
    const ok = result.ok || result.code === 'too-few';
    if (item.topicId !== undefined) {
        markTopicDigest(input.board, item.topicId, result.entry?.id, ok ? undefined : (result.message ?? result.code), input.now);
    }
    return {
        status: 'ran',
        item,
        ok,
        refs: result.refs.length,
        ...(ok ? {} : { message: result.message ?? result.code }),
    };
}
