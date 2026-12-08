import { LEARN_ERROR } from '../core/learn.js';
import { LEARN_TOPIC_POLICY } from '../core/learn_topic.js';
import { block } from '../llm/prompt_blocks.js';
import { OWNER_SCOPE } from '../core/scope.js';
const MAX_INPUT_CHARS = 20_000;
const MAX_INPUT_ENTRIES = 80;
const MAX_ENTRY_CHARS = 300;
const SYSTEM = [
    '你正在把同一个主题下的一串短学问整理成一篇主题笔记。',
    '这不是再学一遍：只压缩、归类、结构化已有条目，不新增任何事实。',
    '每条结论后面用 [条目id] 标来源；没有来源的判断不要写。',
    '正文固定四段，用这四行做小标题：',
    '已确认',
    '仍空白',
    '反例或争议',
    '怎么用',
    '长度可以到 2400 字，但必须明显短于被合并条目的总长；宁短勿长。',
    '只输出一个 JSON 对象：{"title":"...","content":"...","tags":["..."]}，不要解释、不要代码块。',
].join('\n');
function flat(value, max) {
    return (value ?? '').replace(/\s+/gu, ' ').trim().slice(0, max);
}
function prose(value, max) {
    if (typeof value !== 'string')
        return '';
    return value
        .replace(/\r\n?/gu, '\n')
        .split('\n')
        .map((line) => line.replace(/[ \t]+/gu, ' ').trim())
        .join('\n')
        .replace(/\n{3,}/gu, '\n\n')
        .trim()
        .slice(0, max);
}
function tagsOf(value) {
    if (!Array.isArray(value))
        return [];
    const out = [];
    for (const item of value) {
        const tag = flat(typeof item === 'string' ? item : undefined, 12).replace(/\s+/gu, '');
        if (tag === '' || out.includes(tag))
            continue;
        out.push(tag);
        if (out.length >= 4)
            break;
    }
    return out;
}
function jsonSlice(raw) {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    return start === -1 || end <= start ? undefined : raw.slice(start, end + 1);
}
export function parseDigest(raw) {
    const slice = jsonSlice(raw);
    if (slice === undefined)
        return { kind: 'bad', message: '输出里没有 JSON 对象' };
    let data;
    try {
        data = JSON.parse(slice);
    }
    catch {
        return { kind: 'bad', message: '模型输出不是合法 JSON（引号或换行未转义）' };
    }
    if (typeof data !== 'object' || data === null)
        return { kind: 'bad', message: '输出不是对象' };
    const record = data;
    const title = flat(typeof record['title'] === 'string' ? record['title'] : undefined, 60);
    const content = prose(record['content'], LEARN_TOPIC_POLICY.digestContentMax);
    if (title === '' || content === '')
        return { kind: 'bad', message: '缺 title 或 content' };
    return {
        kind: 'ok',
        draft: {
            title,
            content,
            tags: tagsOf(record['tags']),
            kind: 'digest',
        },
    };
}
function entryLine(entry) {
    const tags = entry.tags.length === 0 ? '' : ` #${entry.tags.join(' #')}`;
    return `[${entry.id}] ${flat(entry.title, 60)}：${flat(entry.content, MAX_ENTRY_CHARS)}${tags}`;
}
function contextOf(topic, entries) {
    const lines = [
        `主题：${topic.label}`,
        `系列：${topic.seriesLabel} / 领域：${topic.domain}`,
        `要回答：${topic.question}`,
        ...(topic.openQuestions.length === 0 ? [] : ['开放问题：', ...topic.openQuestions.map((item) => `- ${item}`)]),
        '',
        `需要整理的条目（${entries.length} 条）：`,
    ];
    let used = lines.join('\n').length;
    const chosen = [];
    for (const entry of entries) {
        const line = entryLine(entry);
        if (chosen.length >= MAX_INPUT_ENTRIES || used + line.length > MAX_INPUT_CHARS)
            break;
        chosen.push(entry);
        lines.push(line);
        used += line.length + 1;
    }
    return lines.join('\n');
}
function chosenEntries(topic, knowledge) {
    return knowledge.scan(2000)
        .filter((entry) => entry.topicId === topic.id)
        .filter((entry) => entry.kind !== 'digest' || entry.supersededBy === undefined);
}
export function createLearnDigestRuntime(deps) {
    const now = deps.now ?? Date.now;
    const tell = (text) => {
        try {
            deps.note?.(text);
        }
        catch {
        }
    };
    async function consolidate(topic) {
        const entries = chosenEntries(topic, deps.knowledge);
        const fresh = entries.filter((entry) => entry.kind !== 'digest');
        if (fresh.length === 0 && topic.digestId !== undefined) {
            return { ok: true, refs: [] };
        }
        if (entries.length < 2)
            return { ok: false, refs: [], code: 'too-few', message: '不到两条，先不整理' };
        const totalChars = entries.reduce((sum, entry) => sum + entry.content.length, 0);
        const context = contextOf(topic, entries);
        let result;
        try {
            result = await deps.infer.run({
                purpose: 'learn',
                scope: OWNER_SCOPE,
                systemBlocks: [block('learn_digest.system', SYSTEM)],
                blocks: [
                    block('learn_digest.context', context),
                    block('learn_digest.prompt', '只压缩上面这些条目；四段结构；每条结论带条目 id。只回 JSON。'),
                ],
                temperature: 0.2,
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            tell(`主题整理调用失败：${message}`);
            return { ok: false, refs: [], code: LEARN_ERROR.noModel, message };
        }
        if (!result.ok) {
            const message = result.reason === 'no-model' ? '没有可用的模型' : `模型槽忙：${result.reason}`;
            tell(`主题整理没跑成：${message}`);
            return { ok: false, refs: [], code: LEARN_ERROR.noModel, message };
        }
        const parsed = parseDigest(result.text);
        if (parsed.kind === 'bad') {
            tell(`主题整理输出读不出来：${parsed.message}`);
            return { ok: false, refs: [], code: LEARN_ERROR.unparseable, message: parsed.message };
        }
        if (totalChars > 400 && parsed.draft.content.length > Math.floor(totalChars * 0.85)) {
            tell(`主题整理没有压缩：${parsed.draft.content.length} 字 / 原文 ${totalChars} 字`);
            return { ok: false, refs: [], code: 'digest-too-long', message: '整理条没有比原文明显短' };
        }
        const at = new Date(now()).toISOString();
        const entry = deps.knowledge.applyDigest({
            digest: {
                ...parsed.draft,
                source: { kind: 'digest', name: `主题整理：${topic.label}`, at },
                focus: topic.question,
                topicId: topic.id,
                topicLabel: topic.label,
                seriesId: topic.seriesId,
                seriesLabel: topic.seriesLabel,
                domain: topic.domain,
                tags: [...topic.tags, ...parsed.draft.tags],
                distilledBy: result.model === '' ? 'host' : result.model,
            },
            refs: entries.map((entry) => entry.id),
            batchId: `learn-digest-${Date.parse(at).toString(36)}`,
            at,
            note: `主题整理「${topic.label}」：${entries.length} 条 → ${parsed.draft.title}`,
        });
        if (entry === undefined) {
            tell(`主题整理写不进库：「${topic.label}」`);
            return { ok: false, refs: [], code: LEARN_ERROR.storeUnavailable, message: '学问库写不进整理条' };
        }
        tell(`主题整理「${topic.label}」：${entries.length} 条压成一篇`);
        try {
            deps.syncVectors?.();
        }
        catch {
        }
        return { ok: true, entry, refs: entries.map((item) => item.id) };
    }
    return { consolidate };
}
