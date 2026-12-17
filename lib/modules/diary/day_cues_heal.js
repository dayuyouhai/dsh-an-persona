import { block } from '../../llm/prompt_blocks.js';
import { CUES_VERSION, cleanCues, pickGenericCues } from '../../memory/day_cues.js';
import { SELF_FACT_KEYS, FACT_LABEL_DEFAULTS, cleanFactLabels, isFactLabelKey } from '../../memory/fact_labels.js';
import { localDateKey } from '../../core/time.js';
import { systemTimer } from '../../core/clock.js';
import { dayEventLines } from './day_summary_prompt.js';
function isAbortError(error) {
    if (typeof error !== 'object' || error === null)
        return false;
    const row = error;
    const name = typeof row.name === 'string' ? row.name : '';
    const message = typeof row.message === 'string' ? row.message : '';
    return name === 'AbortError' || message === 'This operation was aborted' || message === 'aborted';
}
const COVERAGE_SYSTEM = [
    '你是日段检索词生成器。只给指定段落补检索关键词，不重写摘要或事件。',
    '输出严格 JSON：{"cues":["..."]}。不要代码围栏，不要前后解释。',
    '规则：6–12 个、每个 2–6 字；覆盖同义动作、口语叫法、上位类别、相关实体；只依据材料里出现过的事和词，不编造；不写泛词（聊天、说话、对话、事情、东西、心情、记录、内容、今天、昨天、早上、晚上之类）；不重复。',
].join('\n');
const REWRITE_SYSTEM = [
    '你是日段检索词修补器。判断失败问句真正指向哪些段；只对确实相关的段重写 cues，无关就返回空 updates。',
    '输出严格 JSON：{"updates":[{"section":编号,"cues":["..."]}]}。不要代码围栏，不要前后解释。',
    '整体重写不是追加：保留仍有效的旧词、删掉无关旧词、补上能把失败问句与本段连起来的真实相关说法，不许编造；6–12 个、2–6 字；不写泛词。',
].join('\n');
const FACT_SYSTEM = [
    '你是事实检索标签学习器。判断失败问句真正在问哪一类信息；只输出该 key 的新增问法标签；无关返回 none。',
    '输出严格 JSON：{"target":"self:<键>|slot:<键>|none","labels":["2-8字"]}。不要代码围栏，不要前后解释。',
    '2–8 字、只写问法词/近义词，不写答案/事实值/泛词。',
].join('\n');
function parseObject(text) {
    const cleaned = text.replace(/```(?:json)?/gu, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end <= start)
        return undefined;
    try {
        const value = JSON.parse(cleaned.slice(start, end + 1));
        return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : undefined;
    }
    catch {
        return undefined;
    }
}
function sectionInput(entry, section, extra) {
    return {
        id: section.id,
        from: section.from,
        to: section.to,
        title: extra?.title ?? section.title,
        summary: extra?.summary ?? section.summary,
        eventIds: section.eventIds,
        ...(section.chatIds === undefined ? {} : { chatIds: section.chatIds }),
        weight: section.weight,
        ...(section.cues === undefined || section.cues.length === 0 ? {} : { cues: section.cues }),
        ...(section.cuesVersion === undefined ? {} : { cuesVersion: section.cuesVersion }),
        ...(extra?.cues === undefined ? {} : { cues: extra.cues }),
        ...(extra?.cuesVersion === undefined ? {} : { cuesVersion: extra.cuesVersion }),
    };
}
export function pruneGenericCues(store) {
    const entries = store.list(500).filter((entry) => entry.status !== 'draft');
    const generic = pickGenericCues(entries.flatMap((entry) => entry.sections.map((section) => section.cues ?? [])));
    if (generic.size === 0)
        return 0;
    let changed = 0;
    for (const entry of entries) {
        let dirty = false;
        const sections = entry.sections.map((section) => {
            const cues = cleanCues((section.cues ?? []).filter((cue) => !generic.has(cue)));
            if (cues.length === (section.cues ?? []).length)
                return sectionInput(entry, section);
            dirty = true;
            changed += 1;
            return sectionInput(entry, section, { cues, ...(section.cuesVersion === undefined ? {} : { cuesVersion: section.cuesVersion }) });
        });
        if (!dirty)
            continue;
        store.put({
            date: entry.date,
            at: entry.at,
            headline: entry.headline,
            sections,
            sources: entry.sources,
            ...(entry.model === undefined ? {} : { model: entry.model }),
            status: entry.status,
            ...(entry.finalAt === undefined ? {} : { finalAt: entry.finalAt }),
        });
    }
    return changed;
}
export function createDayCuesHeal(deps) {
    const now = deps.now ?? (() => Date.now());
    const nowIso = () => new Date(now()).toISOString();
    let running = false;
    let waiting = false;
    let stopFlag = false;
    let done = 0;
    let total = 0;
    let lastAt = '';
    let lastError = '';
    const pauseWaitMs = Math.max(0, deps.pauseWaitMs ?? 1000);
    const entries = () => deps.store.list(500).filter((entry) => entry.status !== 'draft');
    const callDay = async (request) => {
        if (!deps.infer.available('day'))
            return { kind: 'unavailable' };
        let result;
        try {
            result = await deps.infer.run(request);
        }
        catch (error) {
            return isAbortError(error) ? { kind: 'pause' } : { kind: 'failed' };
        }
        if (!result.ok) {
            return result.reason === 'foreground' || result.reason === 'busy' ? { kind: 'pause' } : { kind: 'unavailable' };
        }
        return { kind: 'text', text: result.text };
    };
    const backoff = (key) => {
        const failed = deps.failures.get(key);
        if (failed === undefined)
            return false;
        if (failed.dead)
            return true;
        return failed.nextAt !== '' && failed.nextAt > nowIso();
    };
    const scanCoverage = (options) => {
        const out = [];
        for (const entry of entries()) {
            for (const section of entry.sections) {
                if ((section.cuesVersion ?? 0) >= CUES_VERSION)
                    continue;
                const key = `cues:${entry.date}:${section.id}`;
                if (options?.ignoreBackoff !== true && backoff(key))
                    continue;
                out.push({ date: entry.date, entry, section, key });
            }
        }
        return out;
    };
    const pendingCoverage = () => scanCoverage({ ignoreBackoff: true }).length;
    const putSummary = (entry, sections) => deps.store.put({
        date: entry.date,
        at: nowIso(),
        headline: entry.headline,
        sections,
        sources: entry.sources,
        ...(entry.model === undefined ? {} : { model: entry.model }),
        status: entry.status,
        ...(entry.finalAt === undefined ? {} : { finalAt: entry.finalAt }),
    }) !== undefined;
    const coverageMaterial = (entry, section) => {
        const ids = new Set(section.eventIds);
        const events = deps.events.all()
            .filter((event) => localDateKey(event.at) === entry.date && ids.has(event.id))
            .sort((left, right) => left.at.localeCompare(right.at) || left.id.localeCompare(right.id));
        return [
            `日期：${entry.date}`,
            `段标题：${section.title}`,
            `段摘要：${section.summary}`,
            '【事件】',
            dayEventLines(events),
        ].join('\n');
    };
    const runCoverage = async (task) => {
        const call = await callDay({
            purpose: 'day',
            systemBlocks: [block('day.cues.system', COVERAGE_SYSTEM)],
            blocks: [
                block('day.cues.material', coverageMaterial(task.entry, task.section)),
                block('day.cues.prompt', '请只输出该段的检索词 JSON。'),
            ],
            temperature: 0.3,
            maxTokens: 1200,
        });
        if (call.kind === 'pause')
            return 'paused';
        if (call.kind === 'unavailable')
            return 'unavailable';
        const text = call.kind === 'text' ? call.text : undefined;
        const parsed = text === undefined ? undefined : parseObject(text);
        const cues = cleanCues(parsed?.['cues']);
        if (cues.length === 0) {
            const failed = deps.failures.fail(task.key, text === undefined ? 'infer-failed' : 'empty-cues', now());
            if (failed.dead && failed.attempts === 3)
                deps.onProblem?.(`day-cues: 覆盖连续 3 次失败：${task.date}/${task.section.id}`);
            return 'done';
        }
        const sections = task.entry.sections.map((section) => section.id === task.section.id
            ? sectionInput(task.entry, section, { cues, cuesVersion: CUES_VERSION })
            : sectionInput(task.entry, section));
        if (!putSummary(task.entry, sections)) {
            const failed = deps.failures.fail(task.key, 'store-failed', now());
            if (failed.dead && failed.attempts === 3)
                deps.onProblem?.(`day-cues: 覆盖连续 3 次失败：${task.date}/${task.section.id}`);
            return 'done';
        }
        deps.failures.clear(task.key);
        lastAt = nowIso();
        lastError = '';
        return 'done';
    };
    const failAsk = (ask, error, label) => {
        const failed = deps.asks.fail(ask.id, error, now());
        if (failed.dead && failed.attempts === 3)
            deps.onProblem?.(`day-cues: ${label}连续 3 次失败：${error}`);
    };
    const runRewrite = async (ask) => {
        if (!deps.infer.available('day'))
            return 'unavailable';
        const dates = (await deps.searchDayDates(ask.query)).slice(0, 3);
        const candidates = [];
        for (const date of dates) {
            const entry = deps.store.get(date);
            if (entry === undefined || entry.status === 'draft')
                continue;
            for (const section of entry.sections) {
                if (candidates.length >= 6)
                    break;
                candidates.push({ number: candidates.length + 1, date, entry, section });
            }
        }
        if (candidates.length === 0) {
            deps.asks.resolve(ask.id);
            return 'done';
        }
        const lines = [`失败问句：${ask.query}`, '【候选段】'];
        for (const item of candidates) {
            lines.push(`${item.number}. [${item.date}] ${item.section.title}：${item.section.summary}`);
            lines.push(`   现有 cues：${(item.section.cues ?? []).join('、') || '（无）'}`);
        }
        const call = await callDay({
            purpose: 'day',
            systemBlocks: [block('day.cues.rewrite.system', REWRITE_SYSTEM)],
            blocks: [
                block('day.cues.rewrite.material', lines.join('\n')),
                block('day.cues.rewrite.prompt', '请输出需要重写段的 cues JSON；无关则 updates 为空。'),
            ],
            temperature: 0.3,
            maxTokens: 1200,
        });
        if (call.kind === 'pause')
            return 'paused';
        if (call.kind === 'unavailable')
            return 'unavailable';
        const text = call.kind === 'text' ? call.text : undefined;
        const parsed = text === undefined ? undefined : parseObject(text);
        if (parsed === undefined || !Array.isArray(parsed['updates'])) {
            failAsk(ask, text === undefined ? 'infer-failed' : 'bad-rewrite', '重写');
            return 'done';
        }
        const updates = parsed['updates'];
        if (updates.length === 0) {
            deps.asks.resolve(ask.id);
            return 'done';
        }
        const valid = new Map();
        for (const raw of updates) {
            if (typeof raw !== 'object' || raw === null)
                continue;
            const row = raw;
            const number = typeof row['section'] === 'number' ? row['section'] : Number(row['section']);
            if (!Number.isInteger(number) || number < 1 || number > candidates.length)
                continue;
            const title = row['title'] === undefined ? undefined : typeof row['title'] === 'string' ? row['title'].trim().slice(0, 20) : '';
            const summary = row['summary'] === undefined ? undefined : typeof row['summary'] === 'string' ? row['summary'].trim().slice(0, 300) : '';
            if (title === '' || summary === '')
                continue;
            const cues = cleanCues(row['cues']);
            if (cues.length === 0)
                continue;
            valid.set(number, { cues, ...(title === undefined ? {} : { title }), ...(summary === undefined ? {} : { summary }) });
        }
        if (valid.size === 0) {
            failAsk(ask, 'bad-rewrite', '重写');
            return 'done';
        }
        const byDate = new Map();
        for (const item of candidates) {
            const update = valid.get(item.number);
            if (update === undefined)
                continue;
            const map = byDate.get(item.date) ?? new Map();
            map.set(item.section.id, update);
            byDate.set(item.date, map);
        }
        let stored = true;
        for (const [date, sectionUpdates] of byDate) {
            const entry = deps.store.get(date);
            if (entry === undefined) {
                stored = false;
                continue;
            }
            const sections = entry.sections.map((section) => {
                const update = sectionUpdates.get(section.id);
                return update === undefined
                    ? sectionInput(entry, section)
                    : sectionInput(entry, section, { ...update, cuesVersion: CUES_VERSION });
            });
            if (!putSummary(entry, sections))
                stored = false;
        }
        if (!stored) {
            failAsk(ask, 'store-failed', '重写');
            return 'done';
        }
        deps.asks.resolve(ask.id);
        lastAt = nowIso();
        lastError = '';
        return 'done';
    };
    const factMaterial = (query) => {
        const lines = [`失败问句：${query}`, '【可补充标签的 key】'];
        for (const key of SELF_FACT_KEYS) {
            lines.push(`self:${key}｜默认：${(FACT_LABEL_DEFAULTS.self[key] ?? []).join('、')}｜已学：${deps.factLabels.learned(`self:${key}`).join('、') || '（无）'}`);
        }
        for (const [key, labels] of Object.entries(FACT_LABEL_DEFAULTS.slot)) {
            lines.push(`slot:${key}｜默认：${labels.join('、')}｜已学：${deps.factLabels.learned(`slot:${key}`).join('、') || '（无）'}`);
        }
        return lines.join('\n');
    };
    const runFactAsk = async (ask) => {
        const call = await callDay({
            purpose: 'day',
            systemBlocks: [block('day.fact_labels.system', FACT_SYSTEM)],
            blocks: [block('day.fact_labels.prompt', `${factMaterial(ask.query)}\n\n请输出 JSON：{"target":"self:<键>|slot:<键>|none","labels":["2-8字"]}`)],
            temperature: 0.2,
            maxTokens: 300,
        });
        if (call.kind === 'pause')
            return 'paused';
        if (call.kind === 'unavailable')
            return 'unavailable';
        const text = call.kind === 'text' ? call.text : undefined;
        const parsed = text === undefined ? undefined : parseObject(text);
        if (parsed === undefined) {
            failAsk(ask, text === undefined ? 'infer-failed' : 'bad-fact-labels', '事实标签学习');
            return 'done';
        }
        const target = typeof parsed['target'] === 'string' ? parsed['target'].trim() : '';
        if (target === 'none') {
            deps.asks.resolve(ask.id);
            return 'done';
        }
        if (!isFactLabelKey(target)) {
            failAsk(ask, 'bad-fact-labels', '事实标签学习');
            return 'done';
        }
        const labels = cleanFactLabels(parsed['labels']);
        if (labels.length > 0)
            deps.factLabels.merge(target, labels);
        deps.asks.resolve(ask.id);
        lastAt = nowIso();
        lastError = '';
        return 'done';
    };
    const pickTask = () => {
        const cover = scanCoverage()[0];
        if (cover !== undefined)
            return { kind: 'cover', task: cover };
        const dayAsk = deps.asks.pending('day', now(), 1)[0];
        if (dayAsk !== undefined)
            return { kind: 'rewrite', ask: dayAsk };
        const factAsk = deps.asks.pending('fact', now(), 1)[0];
        if (factAsk !== undefined)
            return { kind: 'fact', ask: factAsk };
        return undefined;
    };
    const status = () => {
        let totalSections = 0;
        let covered = 0;
        for (const entry of entries()) {
            for (const section of entry.sections) {
                totalSections += 1;
                if ((section.cuesVersion ?? 0) >= CUES_VERSION)
                    covered += 1;
            }
        }
        const error = lastError || deps.failures.latestError();
        return {
            pendingCoverage: scanCoverage({ ignoreBackoff: true }).length,
            pendingAsks: deps.asks.count('day') + deps.asks.count('fact'),
            pendingDayAsks: deps.asks.count('day'),
            pendingFactAsks: deps.asks.count('fact'),
            running,
            ...(waiting ? { waiting: true } : {}),
            done: running ? done : covered,
            total: running ? total : totalSections,
            ...(lastAt === '' ? {} : { lastAt }),
            ...(error === undefined || error === '' ? {} : { lastError: error }),
        };
    };
    const processOne = async () => {
        const picked = pickTask();
        if (picked === undefined)
            return 'skipped';
        if (picked.kind === 'cover')
            return runCoverage(picked.task);
        if (picked.kind === 'rewrite')
            return runRewrite(picked.ask);
        return runFactAsk(picked.ask);
    };
    const tick = async () => {
        if (running)
            return 'skipped';
        const result = await processOne();
        if (result === 'unavailable') {
            lastError = 'day 模型不可用';
            return 'skipped';
        }
        if (result === 'paused')
            return 'skipped';
        if (result === 'done')
            done += 1;
        return result;
    };
    const run = (stop) => {
        if (stop === true) {
            stopFlag = true;
            return status();
        }
        if (running)
            return status();
        running = true;
        waiting = false;
        stopFlag = false;
        deps.failures.clearAll();
        deps.asks.releaseAll('day');
        deps.asks.releaseAll('fact');
        total = pendingCoverage() + deps.asks.count('day') + deps.asks.count('fact');
        done = 0;
        lastError = '';
        void (async () => {
            try {
                while (!stopFlag) {
                    const result = await processOne();
                    if (result === 'paused') {
                        waiting = true;
                        await new Promise((resolve) => { systemTimer.timeout(resolve, pauseWaitMs); });
                        continue;
                    }
                    waiting = false;
                    if (result === 'skipped' || result === 'unavailable') {
                        if (result === 'unavailable')
                            lastError = 'day 模型不可用';
                        break;
                    }
                    done += 1;
                    await new Promise((resolve) => { systemTimer.timeout(resolve, 0); });
                }
                if (pendingCoverage() === 0)
                    pruneGenericCues(deps.store);
            }
            catch (error) {
                lastError = error instanceof Error ? error.message : String(error);
            }
            finally {
                waiting = false;
                lastAt = nowIso();
                running = false;
            }
        })();
        return status();
    };
    return { status, tick, run, processOne, pruneGenericCues };
}
