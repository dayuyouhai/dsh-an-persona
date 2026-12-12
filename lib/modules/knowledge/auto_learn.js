import { LEARN_ERROR } from '../../core/learn.js';
import { LEARN_TOPIC_POLICY, topicView } from '../../core/learn_topic.js';
import { LEDGER_KEYS } from '../../memory/db/ledger.js';
import { addTopic, blockedDomains, blockedSeries, boardStatus, loadTopicBoard, markTopicDigest, noteSourceMiss, normalizeBoard, parkTopic, pickTopic, pruneBoard, resetSourceMisses, reviveParked, saveTopicBoard, settleTopic, topicFromKeyword, } from './learn_topics.js';
import { planAutoLearn, } from './learn_auto_plan.js';
const RETRY_BASE_MS = 60_000;
const SOURCE_PROBE_QUERY = '天气预报';
const SOURCE_COOLDOWNS_MS = [60_000, 5 * 60_000, 15 * 60_000, 30 * 60_000, 60 * 60_000];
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
        const next = state.sourceProbeAt === undefined ? 0 : Date.parse(state.sourceProbeAt);
        return Number.isFinite(next) && at < next ? 'down' : 'probe';
    };
    const markSourceOk = () => {
        patch({ sourceState: 'ok', sourceProbeAt: undefined, sourceDownCount: undefined, sourceError: undefined });
    };
    const markSourceDown = (message, at) => {
        const count = (read().sourceDownCount ?? 0) + 1;
        const delay = SOURCE_COOLDOWNS_MS[Math.min(count - 1, SOURCE_COOLDOWNS_MS.length - 1)];
        patch({
            sourceState: 'down',
            sourceProbeAt: iso(at + delay),
            sourceDownCount: count,
            sourceError: message,
        });
        return at + delay;
    };
    const probeSource = async () => {
        if (deps.search === undefined)
            return { ok: false, message: '没有接搜索口' };
        try {
            const outcome = await deps.search(deps.probeQuery ?? SOURCE_PROBE_QUERY);
            if (outcome.ok && outcome.hits.length > 0)
                return { ok: true };
            return {
                ok: false,
                message: outcome.ok ? '探针返回 0 条来源' : `${outcome.code}：${outcome.message}`,
            };
        }
        catch (error) {
            return { ok: false, message: error instanceof Error ? error.message : String(error) };
        }
    };
    function pickKeyword(settings, state) {
        const keywords = settings.keywords;
        if (keywords.length === 0)
            return { cursor: state.cursor ?? 0 };
        const cursor = (state.cursor ?? 0) % keywords.length;
        return { keyword: keywords[cursor], cursor: (cursor + 1) % keywords.length };
    }
    async function runLocal(folder, focus, topic, model) {
        patch({ lastSource: 'local', lastFolder: folder, ...(model === undefined ? {} : { lastModel: model }) });
        const learned = await deps.learn.learnFolder(folder, focus, topicTag(topic));
        if (!learned.ok) {
            const failure = `${learned.code}：${learned.message}`;
            tell(`自主学习文件夹「${folderLabel(folder)}」没学成：${failure}`);
            return { outcome: 'error', titles: [], failure };
        }
        const titles = learned.entries.map((entry) => entry.title);
        if (titles.length > 0) {
            tell(`自主学习「${topic.label}」：文件夹「${folderLabel(folder)}」学到「${titles.join('」「')}」`);
            return { outcome: 'progress', titles };
        }
        tell(`自主学习「${topic.label}」：文件夹「${folderLabel(folder)}」看了，没有值得留的`);
        return { outcome: 'stalled', titles: [] };
    }
    async function runSearch(keyword, cursor, focus, topic, model) {
        patch({ lastSource: 'search', lastKeyword: keyword, cursor, ...(model === undefined ? {} : { lastModel: model }) });
        const learned = await deps.learn.learnNow({ search: keyword, focus, topic: topicTag(topic) });
        if (!learned.ok) {
            const failure = `${learned.code}：${learned.message}`;
            tell(`自主学习「${topic.label}」没学成：${failure}`);
            return { outcome: learned.code === LEARN_ERROR.emptyPage ? 'source-miss' : 'error', titles: [], failure };
        }
        const titles = learned.entries.map((entry) => entry.title);
        if (titles.length > 0) {
            tell(`自主学习「${topic.label}」：搜「${keyword}」学到「${titles.join('」「')}」`);
            return { outcome: 'progress', titles };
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
    function keywordFromTopic(topic) {
        const tag = topic.tags.map((item) => item.trim()).find((item) => item !== '');
        if (tag !== undefined)
            return tag.slice(0, 30);
        const question = (topic.openQuestions[0] ?? topic.question).trim();
        const quoted = question.match(/[「“"]([^」”"]{2,20})[」”"]/u)?.[1]?.trim();
        if (quoted !== undefined && quoted !== '')
            return quoted.slice(0, 30);
        return question === '' ? undefined : question.slice(0, 30);
    }
    function fallbackFocus(source, keyword, topic) {
        const word = keyword?.trim() ?? '';
        if (source === 'search' && word !== '')
            return `我想弄清「${word}」，补上「${topic.label}」里的空白`;
        return `我想翻翻自己存的东西，看看能不能接上「${topic.label}」`;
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
        if (sources.length === 0) {
            const message = settings.folderEnabled
                ? `${LEARN_ERROR.badFolder}：文件夹学习已开，但还没有选文件夹`
                : `${LEARN_ERROR.noSource}：搜索学习和文件夹学习都没有开`;
            failCycle(message, { lastSource: undefined, lastFolder: undefined });
            tell(message);
            return;
        }
        const nowMs = now();
        let searchOk = state.sourceState === 'ok';
        if (sources.includes('search')) {
            const gate = sourceGate(state, nowMs);
            if (gate === 'down') {
                const until = state.sourceProbeAt === undefined ? nowMs + SOURCE_COOLDOWNS_MS[0] : Date.parse(state.sourceProbeAt);
                if (sources.includes('local')) {
                    sources = sources.filter((item) => item !== 'search');
                }
                else {
                    deferTo(Number.isFinite(until) ? until : nowMs + SOURCE_COOLDOWNS_MS[0], `搜索源故障：${state.sourceError ?? '等待探针恢复'}`);
                    tell('搜索源故障，题目保持不动，等探针恢复');
                    return;
                }
            }
            else if (gate === 'probe' || board.topics.some((topic) => topic.status === 'parked' && topic.stopReason === 'source')) {
                const probe = await probeSource();
                if (probe.ok) {
                    markSourceOk();
                    searchOk = true;
                }
                else {
                    const until = markSourceDown(probe.message ?? '探针 0 源', nowMs);
                    if (sources.includes('local')) {
                        sources = sources.filter((item) => item !== 'search');
                    }
                    else {
                        deferTo(until, `搜索源故障：${probe.message ?? '探针 0 源'}`);
                        tell('搜索源故障，题目保持不动，等探针恢复');
                        return;
                    }
                }
            }
        }
        if (reviveParked(board, nowMs, { source: searchOk, quota: true }) > 0) {
            pruneBoard(board);
            saveTopicBoard(deps.ledger, board);
            tell('暂停的主题已按源健康/配额窗口放回');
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
            settleCycle({ lastError: `${LEARN_ERROR.noTopic}：为领域配额暂停「${pick.topic.label}」` });
            tell(`主题「${pick.topic.label}」先暂停，给新领域腾位置`);
            return;
        }
        const picked = pickKeyword(settings, state);
        let keyword = picked.keyword;
        let source = sources[0];
        let focus = '';
        let topic = pick.kind === 'topic' ? pick.topic : undefined;
        const needTopic = topic === undefined;
        const activeTopics = board.topics.filter((item) => item.status === 'active').map(topicView);
        const blockedDomain = blockedDomains(board, nowMs);
        const blockedSerie = blockedSeries(board);
        const recent = deps.recentTitles();
        const context = deps.context?.() ?? { days: [], recentLearn: [] };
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
                topic = pick.kind === 'new' ? pick.fallback : undefined;
            }
            if (topic === undefined) {
                failCycle(`${LEARN_ERROR.noTopic}：新题和现有题重复或系列到预算`);
                tell('自主学习跳过：没有开出可收口的新题');
                return;
            }
        }
        if (topic === undefined && pick.kind === 'new' && pick.fallback !== undefined) {
            topic = pick.fallback;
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
        const result = source === 'local'
            ? await runLocal(settings.localFolder, focus === '' ? fallbackFocus('local', keyword, topic) : focus, topic, plan?.model)
            : await runSearch(keyword, picked.cursor, focus === '' ? fallbackFocus('search', keyword, topic) : focus, topic, plan?.model);
        const record = {
            lastTopicId: topic.id,
            lastTopicLabel: topic.label,
            lastSource: source,
            ...(source === 'search' ? { lastKeyword: keyword } : { lastFolder: settings.localFolder }),
        };
        if (result.outcome === 'source-miss') {
            const probe = await probeSource();
            if (probe.ok) {
                markSourceOk();
                const miss = noteSourceMiss(board, topic.id, keyword ?? '', now());
                if (miss?.close !== undefined)
                    await digestTopic(board, miss.topic);
                pruneBoard(board);
                saveTopicBoard(deps.ledger, board);
                settleCycle({ ...record, lastError: `${LEARN_ERROR.emptyPage}：${result.failure ?? '没有可核验来源'}` });
                tell(miss?.close === undefined
                    ? `「${topic.label}」这一问 0 源，换问法再试（${miss?.topic.sourceMisses ?? 1}/${LEARN_TOPIC_POLICY.maxSourceMisses}）`
                    : `「${topic.label}」连续多问都搜不到来源，归档 unsearchable`);
                return;
            }
            const until = markSourceDown(probe.message ?? '探针 0 源', now());
            deferTo(until, `搜索源故障：${probe.message ?? '探针 0 源'}；本轮不改任何题目`);
            tell('搜索源故障，题目保持不动，等探针恢复');
            return;
        }
        if (result.outcome === 'skipped') {
            markSourceOk();
            resetSourceMisses(board, topic.id);
            pruneBoard(board);
            saveTopicBoard(deps.ledger, board);
            settleCycle({ ...record, lastError: undefined });
            return;
        }
        if (source === 'search') {
            markSourceOk();
            resetSourceMisses(board, topic.id);
        }
        const settlement = settleTopic(board, topic.id, result.outcome, now());
        if (settlement?.close !== undefined) {
            await digestTopic(board, settlement.topic);
        }
        else if (settlement?.midDigest === true) {
            await digestTopic(board, settlement.topic);
        }
        pruneBoard(board);
        saveTopicBoard(deps.ledger, board);
        if (result.outcome === 'error') {
            failCycle(result.failure ?? `${LEARN_ERROR.noModel}：这一轮没有学成`, record);
            return;
        }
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
                ...(state.sourceProbeAt === undefined ? {} : { sourceProbeAt: state.sourceProbeAt }),
                ...(state.sourceError === undefined ? {} : { sourceError: state.sourceError }),
                ...(views.topics.length === 0 ? {} : { topics: views.topics }),
                ...(views.series.length === 0 ? {} : { series: views.series }),
            };
        },
    };
}
