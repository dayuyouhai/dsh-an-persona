import { LEARN_MERGE, } from '../core/learn_merge.js';
import { clusterKnowledge } from '../memory/learn_cluster.js';
import { LEDGER_KEYS } from '../memory/db/ledger.js';
const MAX_ROUNDS = 5;
const PAGE_SIZE = 200;
function fieldOf(entry, key) {
    return (entry[key] ?? '').replace(/\s+/gu, ' ').trim();
}
function genericTitle(title) {
    const flat = title.replace(/\s+/gu, ' ').trim();
    return flat === '' || flat === '一条学问';
}
function completeness(entry) {
    return ['title', 'content', 'insight', 'idea', 'usage']
        .filter((key) => fieldOf(entry, key) !== '')
        .length;
}
function atOf(entry) {
    const at = Date.parse(entry.at);
    return Number.isFinite(at) ? at : 0;
}
function betterMain(left, right) {
    const leftGeneric = genericTitle(left.title) ? 0 : 1;
    const rightGeneric = genericTitle(right.title) ? 0 : 1;
    if (leftGeneric !== rightGeneric)
        return leftGeneric > rightGeneric;
    const leftFields = completeness(left);
    const rightFields = completeness(right);
    if (leftFields !== rightFields)
        return leftFields > rightFields;
    const leftContent = fieldOf(left, 'content').length;
    const rightContent = fieldOf(right, 'content').length;
    if (leftContent !== rightContent)
        return leftContent > rightContent;
    const leftAt = atOf(left);
    const rightAt = atOf(right);
    if (leftAt !== rightAt)
        return leftAt > rightAt;
    return left.id < right.id;
}
function pickMain(entries) {
    return entries.reduce((best, entry) => (betterMain(entry, best) ? entry : best), entries[0]);
}
function longestField(entries, key) {
    const candidates = entries
        .map((entry) => fieldOf(entry, key))
        .filter((text) => text !== '')
        .sort((left, right) => right.length - left.length);
    return candidates[0];
}
function mergeFields(main, entries) {
    const title = genericTitle(main.title)
        ? longestField(entries.filter((entry) => !genericTitle(entry.title)), 'title')
        : undefined;
    const fill = (key) => fieldOf(main, key) === '' ? longestField(entries, key) : undefined;
    const tags = [];
    for (const entry of [main, ...entries]) {
        for (const tag of entry.tags ?? []) {
            const flat = tag.replace(/\s+/gu, '').trim();
            if (flat !== '' && !tags.includes(flat) && tags.length < 4)
                tags.push(flat);
        }
    }
    const content = fill('content');
    const insight = fill('insight');
    const idea = fill('idea');
    const usage = fill('usage');
    return {
        ...(title === undefined ? {} : { title }),
        ...(content === undefined ? {} : { content }),
        ...(insight === undefined ? {} : { insight }),
        ...(idea === undefined ? {} : { idea }),
        ...(usage === undefined ? {} : { usage }),
        ...(tags.length === 0 ? {} : { tags }),
    };
}
export function createLearnMergeRuntime(deps) {
    const now = deps.now ?? (() => Date.now());
    const trace = deps.trace ?? (() => undefined);
    const activeRaw = () => deps.knowledge.scan(20000)
        .filter((entry) => entry.kind !== 'digest')
        .sort((left, right) => left.at.localeCompare(right.at) || left.id.localeCompare(right.id));
    const pageOf = (all, cursor) => {
        if (all.length <= PAGE_SIZE)
            return { entries: all, nextCursor: undefined };
        const found = cursor === undefined ? -1 : all.findIndex((entry) => entry.at > cursor);
        const start = found < 0 ? 0 : found;
        const end = Math.min(all.length, start + PAGE_SIZE);
        const entries = all.slice(start, end);
        return {
            entries,
            nextCursor: end >= all.length ? undefined : entries[entries.length - 1].at,
        };
    };
    const pageClusters = (page) => {
        const pageIds = new Set(page.map((entry) => entry.id));
        const entries = activeRaw().filter((entry) => pageIds.has(entry.id));
        return { entries, found: clusterKnowledge(entries, deps.index()) };
    };
    const due = () => {
        const at = now();
        const state = deps.ledger.read(LEDGER_KEYS.learnMerge);
        const last = state?.lastRunAt === undefined ? 0 : Date.parse(state.lastRunAt);
        if (Number.isFinite(last) && last > 0 && at - last < LEARN_MERGE.intervalMs)
            return false;
        return activeRaw().length >= LEARN_MERGE.minCluster;
    };
    const run = async () => {
        const at = now();
        const stamp = new Date(at).toISOString();
        const state = deps.ledger.read(LEDGER_KEYS.learnMerge);
        const last = state?.lastRunAt === undefined ? 0 : Date.parse(state.lastRunAt);
        if (Number.isFinite(last) && last > 0 && at - last < LEARN_MERGE.intervalMs)
            return 'skipped';
        let total = 0;
        let appliedAny = false;
        const audits = [];
        const page = pageOf(activeRaw(), state?.cursor);
        const nextCursor = page.nextCursor;
        for (let round = 0; round < MAX_ROUNDS; round += 1) {
            const { entries, found } = pageClusters(page.entries);
            if (found.length === 0)
                break;
            let appliedThisRound = false;
            for (const [index, cluster] of found.entries()) {
                const byId = new Map(entries.map((entry) => [entry.id, entry]));
                const picked = cluster.ids
                    .map((id) => byId.get(id))
                    .filter((entry) => entry !== undefined);
                if (picked.length < LEARN_MERGE.minCluster)
                    continue;
                const main = pickMain(picked);
                const fields = mergeFields(main, picked);
                const batchId = `learn-auto-${at.toString(36)}-${round}-${index}`;
                const note = `相似簇自动合并：${picked.length} 条并到主条「${main.title}」`;
                const applied = deps.knowledge.applyMerge({
                    batchId,
                    at: stamp,
                    refs: cluster.ids,
                    keep: main.id,
                    note,
                    ...fields,
                });
                if (applied === undefined) {
                    trace(`学问自动合并失败：${cluster.ids.join('|')}`);
                    continue;
                }
                total += picked.length - 1;
                appliedAny = true;
                appliedThisRound = true;
                audits.push(applied);
                trace(`学问自动合并：${picked.length} 条 → ${main.id}`);
            }
            if (!appliedThisRound)
                break;
        }
        if (!appliedAny) {
            deps.ledger.update(LEDGER_KEYS.learnMerge, (current) => ({
                ...(current ?? {}),
                lastRunAt: stamp,
                lastCount: 0,
                ...(nextCursor === undefined ? { cursor: undefined } : { cursor: nextCursor }),
            }));
            return 'skipped';
        }
        deps.ledger.update(LEDGER_KEYS.learnMerge, (current) => ({
            ...(current ?? {}),
            lastRunAt: stamp,
            lastCount: total,
            ...(nextCursor === undefined ? { cursor: undefined } : { cursor: nextCursor }),
            recent: [...(current?.recent ?? []), ...audits].slice(-20),
        }));
        return 'ran';
    };
    return {
        due,
        dueAt: () => (due() ? now() : undefined),
        run,
        status: () => deps.ledger.read(LEDGER_KEYS.learnMerge) ?? {},
    };
}
