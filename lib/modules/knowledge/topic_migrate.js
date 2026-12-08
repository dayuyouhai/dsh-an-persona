import { addTopic, loadTopicBoard, markTopicDigest, pruneBoard, saveTopicBoard, } from './learn_topics.js';
const TEA_RE = /茶|窨|起花|通花|提花|花渣|茶坯|盖碗|闻香/u;
const JASMINE_RE = /茉莉|窨|起花|通花|提花|花渣|茶坯|盖碗|闻香|花茶/u;
const PROCESS_RE = /窨|通花|收堆|摊凉|起花|提花|下花|花量|茶坯|复火|筛花|筛目|堆温|温差|坯温|花温|含水量|配花量|头窨|连窨/u;
const BREW_RE = /冲泡|泡法|水温|出汤|盖碗|闻香|换茶|咖啡因|闷味|坐杯|泡数|叶底|香气|汤色|耐泡|盖香|夜里|睡前|空腹|泡/u;
const RESIDUE_TITLE_RE = /^花渣|^筛下来的花渣|花渣(的|烘干|处置|利用)/u;
function headOf(entry) {
    return [
        entry.title,
        ...(entry.tags ?? []),
        entry.source?.name ?? '',
        entry.source?.keyword ?? '',
    ].join(' ');
}
function topicHeadOf(entry) {
    return [entry.title, ...(entry.tags ?? [])].join(' ');
}
function isTea(entry) {
    if (entry.kind === 'digest' || (entry.topicId ?? '').trim() !== '')
        return false;
    return TEA_RE.test(headOf(entry));
}
function groupsOf(entries) {
    const process = {
        label: '茉莉花茶的窨制与起花',
        question: '窨制、通花、收堆、摊凉、起花、提花之间怎么接，哪些参数已经站住？',
        seriesLabel: '茉莉花茶工艺',
        tags: ['茉莉花茶', '窨制', '起花'],
        entries: [],
    };
    const brew = {
        label: '茉莉花茶的冲泡与闻香',
        question: '水温、出汤、盖碗闻香、换茶和咖啡因，哪些判断已经站住？',
        seriesLabel: '茉莉花茶工艺',
        tags: ['茉莉花茶', '冲泡', '闻香'],
        entries: [],
    };
    const residue = {
        label: '花渣处置与烘干',
        question: '花渣怎么筛、怎么烘、还能怎么用，哪些环节还空着？',
        seriesLabel: '茉莉花茶工艺',
        tags: ['茉莉花茶', '花渣', '烘干'],
        entries: [],
    };
    const other = {
        label: '茶的冲泡与汤感判断',
        question: '不同茶类的出汤、换茶和茶汤变化，哪些判断已经站住？',
        seriesLabel: '茶与冲泡',
        tags: ['茶', '冲泡', '茶汤'],
        entries: [],
    };
    for (const entry of entries) {
        const head = headOf(entry);
        const topicHead = topicHeadOf(entry);
        if (RESIDUE_TITLE_RE.test(entry.title)) {
            residue.entries.push(entry);
        }
        else if (!JASMINE_RE.test(head)) {
            other.entries.push(entry);
        }
        else if (BREW_RE.test(topicHead)) {
            brew.entries.push(entry);
        }
        else if (PROCESS_RE.test(topicHead)) {
            process.entries.push(entry);
        }
        else {
            process.entries.push(entry);
        }
    }
    return [process, brew, residue, other].filter((group) => group.entries.length > 0);
}
function closeMigrated(topic, count, at) {
    topic.depth = Math.max(topic.depth, count);
    topic.depthBudget = Math.max(topic.depthBudget, count);
    topic.status = 'closed';
    topic.stopReason = 'migrated';
    topic.updatedAt = at;
}
export function createLegacyTeaMigrator(deps) {
    const now = deps.now ?? Date.now;
    const tell = (text) => {
        try {
            deps.note?.(text);
        }
        catch {
        }
    };
    async function run() {
        let board = loadTopicBoard(deps.ledger);
        if (board.legacyTeaMigrated === true)
            return;
        const entries = deps.knowledge.scan(2000).filter(isTea);
        if (entries.length < 2) {
            board.legacyTeaMigrated = true;
            saveTopicBoard(deps.ledger, board);
            return;
        }
        const at = new Date(now()).toISOString();
        const groups = groupsOf(entries);
        for (const group of groups) {
            const topic = addTopic(board, {
                label: group.label,
                question: group.question,
                seriesLabel: group.seriesLabel,
                domain: '茶',
                tags: group.tags,
                openQuestions: [group.question],
            }, now(), { ignoreSeriesBudget: true });
            if (topic === undefined)
                continue;
            deps.knowledge.setTopic(group.entries.map((entry) => entry.id), {
                topicId: topic.id,
                topicLabel: topic.label,
                seriesId: topic.seriesId,
                seriesLabel: topic.seriesLabel,
                domain: topic.domain,
                tags: group.tags,
            });
            closeMigrated(topic, group.entries.length, at);
            if (deps.digest !== undefined) {
                const result = await deps.digest.consolidate(topic);
                const error = result.ok || result.code === 'too-few' ? undefined : result.message;
                markTopicDigest(board, topic.id, result.entry?.id, error, now());
                if (!result.ok && result.code !== 'too-few') {
                    tell(`旧茶线整理「${topic.label}」没成：${result.message ?? result.code}`);
                }
            }
        }
        board.legacyTeaMigrated = true;
        board.legacyTeaMigratedAt = at;
        pruneBoard(board);
        saveTopicBoard(deps.ledger, board);
        tell(`旧茶线已收成系列：${entries.length} 条，${groups.length} 题`);
    }
    return { run };
}
