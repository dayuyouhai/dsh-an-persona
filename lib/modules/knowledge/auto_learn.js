import { LEARN_ERROR } from '../../core/learn.js';
import { LEARN_TOPIC_POLICY, topicView } from '../../core/learn_topic.js';
import { LEDGER_KEYS } from '../../memory/db/ledger.js';
import { addTopic, blockedDomains, blockedSeries, boardStatus, loadTopicBoard, markTopicDigest, noteSourceMiss, normalizeBoard, parkTopic, pickTopic, pruneBoard, resetSourceMisses, reviveParked, sameQuestion, saveTopicBoard, settleTopic, linkTopic, topicFromKeyword, touchTopic, } from './learn_topics.js';
import { fallbackFocus, keywordFromTopic, planAutoLearn, } from './learn_auto_plan.js';
import { digestCounter } from '../../controller/learn_digest.js';
import { runBacklogDigest } from './learn_backlog.js';
import { keywordOfTopic, seedKeywordTopics } from './learn_topic_seed.js';
const RETRY_BASE_MS = 60_000;
const SOURCE_COOLDOWNS_MS = [60_000, 5 * 60_000, 15 * 60_000, 30 * 60_000, 60 * 60_000];
function evidenceOf(learned) {
    const { answered, newQuestions } = learned;
    if (answered === undefined && newQuestions === undefined)
        return {};
    return { evidence: { ...(answered === undefined ? {} : { answered }), ...(newQuestions === undefined ? {} : { newQuestions }) } };
}
const iso = (ms) => new Date(ms).toISOString();
function availableSources(settings) {
    const sources = [];
    if (settings.searchEnabled)
        sources.push('search');
    if (settings.folderEnabled && settings.localFolder.trim() !== '')
        sources.push('local');
    return sources;
}
function folderLabel(path) {
    const parts = path.split(/[\\/]/u).filter((part) => part !== '');
    return parts.pop() ?? path;
}
function topicTag(topic) {
    return {
        topicId: topic.id,
        topicLabel: topic.label,
        seriesId: topic.seriesId,
        seriesLabel: topic.seriesLabel,
        domain: topic.domain,
        tags: topic.tags,
        openQuestions: topic.openQuestions,
    };
}
export function createAutoLearnScheduler(deps) {
    const now = deps.now ?? Date.now;
    const choose = deps.plan ?? ((input) => planAutoLearn(deps.infer, input, deps.hasSearchModel?.() === true));
    let busy = false;
    let wasEnabled = false;
    const read = () => deps.ledger.read(LEDGER_KEYS.learn) ?? {};
    const patch = (change) => {
        deps.ledger.update(LEDGER_KEYS.learn, (prev) => ({ ...(prev ?? {}), ...change }));
    };
    const tell = (text) => {
        try {
            deps.note(text);
        }
        catch {
        }
    };
    const gateOf = (settings, state) => {
        if (!settings.enabled)
            return undefined;
        const retry = state.retryAt === undefined ? 0 : Date.parse(state.retryAt);
        if (Number.isFinite(retry) && retry > 0)
            return retry;
        const base = Math.max(state.enabledAt === undefined ? 0 : Date.parse(state.enabledAt), state.lastRunAt === undefined ? 0 : Date.parse(state.lastRunAt));
        if (!Number.isFinite(base) || base === 0)
            return undefined;
        return base + settings.intervalMinutes * 60_000;
    };
    const nextAtOf = (settings, state) => {
        const gate = gateOf(settings, state);
        return gate === undefined ? undefined : iso(gate);
    };
    const retryDelayMs = (settings, count) => {
        const cap = settings.intervalMinutes * 60_000;
        const delay = RETRY_BASE_MS * 2 ** Math.max(0, count - 1);
        return Math.min(cap, Math.max(RETRY_BASE_MS, delay));
    };
    const settleCycle = (change = {}) => {
        patch({ ...change, lastRunAt: iso(now()), retryAt: undefined, retryCount: undefined });
    };
    const failCycle = (message, change = {}) => {
        const count = (read().retryCount ?? 0) + 1;
        patch({
            ...change,
            lastError: message,
            retryAt: iso(now() + retryDelayMs(deps.settings(), count)),
            retryCount: count,
        });
    };
    const deferTo = (until, message) => {
        patch({ lastError: message, retryAt: iso(until) });
    };
    const sourceGate = (state, at) => {
        if (state.sourceState !== 'down')
            return 'ok';
        const next = state.sourceRetryAt === undefined ? 0 : Date.parse(state.sourceRetryAt);
        return Number.isFinite(next) && at < next ? 'down' : 'ok';
    };
    const markSourceOk = () => {
        patch({ sourceState: 'ok', sourceRetryAt: undefined, sourceDownCount: undefined, sourceError: undefined });
    };
    const markSourceDown = (message, at) => {
        const count = (read().sourceDownCount ?? 0) + 1;
        const delay = SOURCE_COOLDOWNS_MS[Math.min(count - 1, SOURCE_COOLDOWNS_MS.length - 1)];
        patch({
            sourceState: 'down',
            sourceRetryAt: iso(at + delay),
            sourceDownCount: count,
            sourceError: message,
        });
        return at + delay;
    };
    function pickKeyword(settings, state) {
        const keywords = settings.keywords;
        if (keywords.length === 0)
            return { cursor: state.cursor ?? 0 };
        const cursor = (state.cursor ?? 0) % keywords.length;
        return { keyword: keywords[cursor], cursor: (cursor + 1) % keywords.length };
    }
    function seedKeywords() {
        const board = loadTopicBoard(deps.ledger);
        const { created } = seedKeywordTopics(board, deps.settings().keywords, now());
        if (created.length === 0)
            return 0;
        saveTopicBoard(deps.ledger, board);
        return created.length;
    }
    async function runLocal(folder, focus, topic) {
        patch({ lastSource: 'local', lastFolder: folder });
        const learned = await deps.learn.learnFolder(folder, focus, topicTag(topic));
        if (!learned.ok) {
            const failure = `${learned.code}：${learned.message}`;
            tell(`自主学习文件夹「${folderLabel(folder)}」没学成：${failure}`);
            return { outcome: 'error', titles: [], failure };
        }
        const titles = learned.entries.map((entry) => entry.title);
        if (titles.length > 0) {
            const actual = learned.entries[0]?.distilledBy;
            if (actual !== undefined)
                patch({ lastModel: actual });
            tell(`自主学习「${topic.label}」：文件夹「${folderLabel(folder)}」学到「${titles.join('」「')}」`);
            return {
                outcome: 'progress',
                titles,
                entries: learned.entries.filter((entry) => entry.sourceMissing !== true).map((entry) => ({ id: entry.id, title: entry.title })),
                ...evidenceOf(learned),
            };
        }
        tell(`自主学习「${topic.label}」：文件夹「${folderLabel(folder)}」看了，没有值得留的`);
        return { outcome: 'stalled', titles: [] };
    }
    async function runSearch(keyword, cursor, focus, topic) {
        patch({ lastSource: 'search', lastKeyword: keyword, cursor });
        const learned = await deps.learn.learnNow({ search: keyword, focus, topic: topicTag(topic) });
        if (!learned.ok) {
            const failure = `${learned.code}：${learned.message}`;
            tell(`自主学习「${topic.label}」没学成：${failure}`);
            const outcome = learned.code === LEARN_ERROR.busy
                ? 'error'
                : learned.sourceKind === 'miss' || learned.code === LEARN_ERROR.emptyPage
                    ? 'source-miss'
                    : learned.sourceKind === 'unavailable'
                        ? 'source-error'
                        : 'error';
            return { outcome, titles: [], failure };
        }
        const titles = learned.entries.map((entry) => entry.title);
        if (titles.length > 0) {
            const actual = learned.searchModel ?? learned.entries[0]?.distilledBy;
            if (actual !== undefined)
                patch({ lastModel: actual });
            tell(`自主学习「${topic.label}」：搜「${keyword}」学到「${titles.join('」「')}」`);
            return {
                outcome: 'progress',
                titles,
                entries: learned.entries.filter((entry) => entry.sourceMissing !== true).map((entry) => ({ id: entry.id, title: entry.title })),
                ...evidenceOf(learned),
            };
        }
        const kind = learned.skip?.kind ?? 'other';
        if (kind === 'no-source') {
            const failure = learned.skip?.why ?? '没有可核验来源';
            tell(`自主学习「${topic.label}」：搜「${keyword}」没有可核验来源，不改题`);
            return { outcome: 'source-miss', titles: [], failure };
        }
        if (kind === 'no-new') {
            tell(`自主学习「${topic.label}」：搜「${keyword}」看了结果，没有新事实`);
            return { outcome: 'stalled', titles: [] };
        }
        tell(`自主学习「${topic.label}」：搜「${keyword}」看了结果，这轮没有值得留的（${kind}）`);
        return { outcome: 'skipped', titles: [], failure: `skip-${kind}：${learned.skip?.why ?? ''}` };
    }
    async function digestTopic(board, topic) {
        if (deps.digest === undefined)
            return;
        const result = await deps.digest.consolidate(topic);
        const error = result.ok || result.code === 'too-few' ? undefined : result.message;
        markTopicDigest(board, topic.id, result.entry?.id, error, now());
        if (!result.ok && result.code !== 'too-few') {
            tell(`主题整理「${topic.label}」没成：${result.message ?? result.code}`);
        }
        if (result.ok && result.entry !== undefined && topic.threadHeadId !== undefined) {
            const counter = digestCounter(result.entry.content);
            if (counter !== undefined) {
                try {
                    deps.onCounter?.({ headId: topic.threadHeadId, counter });
                }
                catch {
                }
            }
        }
    }
    async function runOnce() {
        const settings = deps.settings();
        const state = read();
        let sources = availableSources(settings);
        let board = loadTopicBoard(deps.ledger);
        if (board.legacyTeaMigrated !== true && deps.migrateLegacy !== undefined) {
            try {
                await deps.migrateLegacy();
                board = loadTopicBoard(deps.ledger);
            }
            catch (error) {
                tell(`旧茶线迁移没跑完：${error instanceof Error ? error.message : String(error)}`);
            }
        }
        const nowMs = now();
        const seeded = seedKeywordTopics(board, settings.keywords, nowMs);
        if (seeded.created.length > 0) {
            saveTopicBoard(deps.ledger, board);
            tell(`固定关键词开题：${seeded.created.map((topic) => topic.label).join('、')}`);
        }
        const searchHealthy = sourceGate(state, nowMs) === 'ok';
        if (reviveParked(board, nowMs, { source: searchHealthy, quota: true }) > 0) {
            pruneBoard(board);
            saveTopicBoard(deps.ledger, board);
            tell('到期的主题已自动恢复');
        }
        if (deps.digest !== undefined && deps.knowledge !== undefined) {
            const backlog = await runBacklogDigest({ board, knowledge: deps.knowledge, digest: deps.digest, now: nowMs });
            if (backlog.status === 'deferred') {
                tell(`积压整理退避中（${backlog.count} 件待重试），本轮先推进其它`);
            }
            if (backlog.status === 'ran') {
                pruneBoard(board);
                saveTopicBoard(deps.ledger, board);
                if (!backlog.ok) {
                    const message = `积压整理「${backlog.item.target.label}」没成：${backlog.message ?? ''}`;
                    failCycle(message);
                    tell(message);
                    return;
                }
                settleCycle({ lastError: undefined });
                if (backlog.refs > 0)
                    tell(`整理积压「${backlog.item.target.label}」：${backlog.refs} 条压成一篇`);
                return;
            }
        }
        if (sources.length === 0) {
            const message = settings.folderEnabled
                ? `${LEARN_ERROR.badFolder}：文件夹学习已开，但还没有选文件夹`
                : `${LEARN_ERROR.noSource}：搜索学习和文件夹学习都没有开`;
            failCycle(message, { lastSource: undefined, lastFolder: undefined });
            tell(message);
            return;
        }
        if (sources.includes('search')) {
            const gate = sourceGate(state, nowMs);
            if (gate === 'down') {
                const until = state.sourceRetryAt === undefined ? nowMs + SOURCE_COOLDOWNS_MS[0] : Date.parse(state.sourceRetryAt);
                if (sources.includes('local')) {
                    sources = sources.filter((item) => item !== 'search');
                }
                else {
                    deferTo(Number.isFinite(until) ? until : nowMs + SOURCE_COOLDOWNS_MS[0], `搜索源故障：${state.sourceError ?? '等待真实运行重试'}`);
                    tell('搜索源故障，题目保持不动，等待下一次真实运行');
                    return;
                }
            }
        }
        const pick = pickTopic(board, nowMs);
        if (pick.kind === 'idle') {
            settleCycle({ lastError: `${LEARN_ERROR.noTopic}：${pick.reason}` });
            tell(`自主学习跳过：${pick.reason}`);
            return;
        }
        if (pick.kind === 'park') {
            parkTopic(board, pick.topic.id, pick.reason, nowMs);
            await digestTopic(board, pick.topic);
            pruneBoard(board);
            saveTopicBoard(deps.ledger, board);
            settleCycle({ lastError: `${LEARN_ERROR.noTopic}：等空位暂停「${pick.topic.label}」` });
            tell(`主题「${pick.topic.label}」先暂停，给新题腾位置`);
            return;
        }
        const picked = pickKeyword(settings, state);
        const topicKeyword = pick.kind === 'topic' ? keywordOfTopic(pick.topic) : undefined;
        let keyword = topicKeyword ?? picked.keyword;
        let source = sources[0];
        let focus = '';
        let topic = pick.kind === 'topic' ? pick.topic : undefined;
        const needTopic = topic === undefined;
        const activeTopics = board.topics.filter((item) => item.status === 'active').map(topicView);
        const blockedDomain = blockedDomains(board, nowMs);
        const blockedSerie = blockedSeries(board);
        const recent = deps.recentTitles();
        const context = deps.context?.() ?? { days: [], recentLearn: [] };
        const threads = deps.threads?.() ?? [];
        let plan;
        try {
            plan = await choose({
                ...context,
                sources,
                hints: recent,
                ...(keyword === undefined ? {} : { keyword }),
                folder: settings.localFolder,
                allowInvent: settings.inventKeyword,
                ...(topic === undefined ? {} : { topic: topicView(topic) }),
                needTopic,
                activeTopics,
                blockedDomains: blockedDomain,
                blockedSeries: blockedSerie,
                pendingThreads: threads,
            });
        }
        catch {
            plan = undefined;
        }
        if (needTopic && plan?.newTopic !== undefined) {
            if (blockedDomain.includes(plan.newTopic.domain)) {
                failCycle(`${LEARN_ERROR.noTopic}：模型又开了被配额挡住的领域「${plan.newTopic.domain}」`);
                tell('自主学习跳过：新题仍落在最近占比过高的领域');
                return;
            }
            topic = addTopic(board, {
                label: plan.newTopic.label,
                question: plan.newTopic.question,
                seriesLabel: plan.newTopic.series,
                domain: plan.newTopic.domain,
                tags: plan.newTopic.tags,
                openQuestions: plan.newTopic.openQuestions,
            }, nowMs);
            if (topic === undefined) {
                failCycle(`${LEARN_ERROR.noTopic}：新题和现有题重复或系列到预算`);
                tell('自主学习跳过：没有开出可收口的新题');
                return;
            }
        }
        if (topic === undefined) {
            if (keyword !== undefined && keyword !== '') {
                const fallback = topicFromKeyword(keyword, nowMs);
                if (fallback !== undefined)
                    topic = addTopic(board, fallback, nowMs);
            }
            if (topic === undefined) {
                failCycle(`${LEARN_ERROR.noTopic}：没有选中可推进的主题`);
                tell('自主学习跳过：没有选中可推进的主题');
                return;
            }
        }
        const askedThread = plan?.threadHeadId === undefined
            ? undefined
            : threads.find((thread) => thread.headId === plan?.threadHeadId);
        if (askedThread !== undefined && !linkTopic(board, topic.id, askedThread.headId, askedThread.question, nowMs)) {
            tell(`线索问题没能挂到「${topic.label}」：题上已挂别的线索或开放问题已满`);
        }
        saveTopicBoard(deps.ledger, board);
        if (plan !== undefined && sources.includes(plan.source)) {
            source = plan.source;
            if (settings.inventKeyword && plan.keyword !== undefined && plan.keyword.trim() !== '') {
                keyword = plan.keyword.trim();
            }
            focus = plan.focus?.trim() ?? '';
        }
        if (source === 'local' && settings.localFolder.trim() === '') {
            failCycle(`${LEARN_ERROR.badFolder}：文件夹学习已开，但还没有选文件夹`);
            tell('自主学习跳过：文件夹学习没有选路径');
            return;
        }
        if (source === 'search' && (keyword === undefined || keyword === '')) {
            if (settings.inventKeyword)
                keyword = keywordFromTopic(topic);
            if (keyword === undefined || keyword === '') {
                if (sources.includes('local')) {
                    source = 'local';
                }
                else {
                    failCycle(`${LEARN_ERROR.noText}：没有可搜的关键字（打开「自己想」或填一个固定关键字）`);
                    tell('自主学习跳过：没有可搜的关键字');
                    return;
                }
            }
        }
        if (source === 'search' && settings.inventKeyword && keyword !== undefined && topic.usedQueries.includes(keyword)) {
            const next = keywordFromTopic(topic);
            if (next !== undefined && !topic.usedQueries.includes(next))
                keyword = next;
        }
        const result = source === 'local'
            ? await runLocal(settings.localFolder, focus === '' ? fallbackFocus('local', keyword, topic) : focus, topic)
            : await runSearch(keyword, picked.cursor, focus === '' ? fallbackFocus('search', keyword, topic) : focus, topic);
        const record = {
            lastTopicId: topic.id,
            lastTopicLabel: topic.label,
            lastSource: source,
            ...(source === 'search' ? { lastKeyword: keyword } : { lastFolder: settings.localFolder }),
        };
        if (result.outcome === 'source-error') {
            const message = result.failure ?? '搜索模型不可用';
            const until = markSourceDown(message, now());
            deferTo(until, `搜索源故障：${message}；本轮不改任何题目`);
            tell('搜索模型不可用：已退避，下一次真实运行会自动重试；题目保持不动');
            return;
        }
        if (result.outcome === 'source-miss') {
            markSourceOk();
            const miss = noteSourceMiss(board, topic.id, keyword ?? '', now());
            if (miss?.close !== undefined)
                await digestTopic(board, miss.topic);
            pruneBoard(board);
            saveTopicBoard(deps.ledger, board);
            settleCycle({ ...record, lastError: result.failure ?? `${LEARN_ERROR.emptyPage}：没有可核验来源` });
            tell(miss?.close === undefined
                ? `「${topic.label}」这一问 0 源，换问法再试（${miss?.topic.sourceMisses ?? 1}/${LEARN_TOPIC_POLICY.maxSourceMisses}）`
                : `「${topic.label}」连续多问都搜不到来源，归档 unsearchable`);
            return;
        }
        if (result.outcome === 'skipped') {
            markSourceOk();
            resetSourceMisses(board, topic.id);
            touchTopic(board, topic.id, now());
            pruneBoard(board);
            saveTopicBoard(deps.ledger, board);
            settleCycle({ ...record, lastError: undefined });
            return;
        }
        if (result.outcome === 'error') {
            failCycle(result.failure ?? `${LEARN_ERROR.noModel}：这一轮没有学成`, record);
            return;
        }
        if (source === 'search') {
            markSourceOk();
            resetSourceMisses(board, topic.id);
        }
        const settlement = settleTopic(board, topic.id, result.outcome, now(), result.evidence);
        if (askedThread !== undefined
            && result.outcome === 'progress'
            && (result.evidence?.answered ?? []).some((item) => sameQuestion(item, askedThread.question))) {
            for (const learned of result.entries ?? []) {
                try {
                    deps.onEvidence?.({
                        headId: askedThread.headId,
                        question: askedThread.question,
                        knowledgeId: learned.id,
                        title: learned.title,
                    });
                }
                catch {
                }
            }
        }
        if (settlement?.close !== undefined) {
            await digestTopic(board, settlement.topic);
        }
        else if (settlement?.midDigest === true) {
            await digestTopic(board, settlement.topic);
        }
        pruneBoard(board);
        saveTopicBoard(deps.ledger, board);
        settleCycle({ ...record, lastError: undefined });
    }
    async function check() {
        if (!deps.active())
            return 'skip';
        const settings = deps.settings();
        if (!settings.enabled) {
            wasEnabled = false;
            return 'skip';
        }
        const state = read();
        if (!wasEnabled || state.enabledAt === undefined) {
            wasEnabled = true;
            patch({ enabledAt: iso(now()), retryAt: undefined, retryCount: undefined });
            return 'armed';
        }
        if (busy)
            return 'skip';
        const gate = gateOf(settings, state);
        if (gate === undefined || now() < gate)
            return 'skip';
        busy = true;
        try {
            await runOnce();
            return 'ran';
        }
        catch (error) {
            const message = `${LEARN_ERROR.storeUnavailable}：${error instanceof Error ? error.message : String(error)}`;
            failCycle(message);
            tell('自主学习失败：' + (error instanceof Error ? error.message : String(error)));
            return 'ran';
        }
        finally {
            busy = false;
        }
    }
    return {
        check,
        seedKeywords,
        dueAt() {
            if (!deps.active())
                return undefined;
            const settings = deps.settings();
            if (!settings.enabled)
                return undefined;
            const next = nextAtOf(settings, read());
            if (next === undefined)
                return now();
            const at = Date.parse(next);
            return Number.isFinite(at) ? at : now();
        },
        status() {
            const settings = deps.settings();
            const state = read();
            const board = loadTopicBoard(deps.ledger);
            const views = boardStatus(board);
            return {
                ...(state.lastRunAt === undefined ? {} : { lastRunAt: state.lastRunAt }),
                ...(nextAtOf(settings, state) === undefined ? {} : { nextAt: nextAtOf(settings, state) }),
                ...(state.lastKeyword === undefined ? {} : { lastKeyword: state.lastKeyword }),
                ...(state.lastFolder === undefined ? {} : { lastFolder: state.lastFolder }),
                ...(state.lastSource === undefined ? {} : { lastSource: state.lastSource }),
                ...(state.lastModel === undefined ? {} : { lastModel: state.lastModel }),
                ...(state.lastError === undefined ? {} : { lastError: state.lastError }),
                ...(state.lastTopicId === undefined ? {} : { lastTopicId: state.lastTopicId }),
                ...(state.lastTopicLabel === undefined ? {} : { lastTopicLabel: state.lastTopicLabel }),
                ...(state.sourceState === undefined ? {} : { sourceState: state.sourceState }),
                ...(state.sourceRetryAt === undefined ? {} : { sourceRetryAt: state.sourceRetryAt }),
                ...(state.sourceError === undefined ? {} : { sourceError: state.sourceError }),
                ...(views.topics.length === 0 ? {} : { topics: views.topics }),
                ...(views.series.length === 0 ? {} : { series: views.series }),
            };
        },
    };
}
