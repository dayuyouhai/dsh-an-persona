import { LEARN_ERROR } from '../core/learn.js';
import { LEARN_TOPIC_POLICY } from '../core/learn_topic.js';
import { block } from '../llm/prompt_blocks.js';
import { OWNER_SCOPE } from '../core/scope.js';
const MAX_INPUT_CHARS = 20_000;
const MAX_INPUT_ENTRIES = 80;
const MAX_ENTRY_CHARS = 300;
const FALLBACK_MODEL = 'local-fallback';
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
export function parseDigest(raw, allowedIds) {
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
    if (allowedIds !== undefined) {
        for (const match of content.matchAll(/\[([^\]\n]{1,80})\]/gu)) {
            const id = (match[1] ?? '').trim();
            if (id === '' || allowedIds.has(id))
                continue;
            return { kind: 'bad', message: `引用了本批之外的条目 id：${id}` };
        }
    }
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
export function digestCounter(content) {
    const lines = content.split('\n').map((line) => line.trim());
    const start = lines.findIndex((line) => line === '反例或争议');
    if (start < 0)
        return undefined;
    const body = [];
    for (const line of lines.slice(start + 1)) {
        if (['已确认', '仍空白', '反例或争议', '怎么用'].includes(line))
            break;
        body.push(line);
    }
    const text = body.join(' ').replace(/\s+/gu, ' ').trim();
    return text === '' ? undefined : text.slice(0, 160);
}
function entryLine(entry) {
    const tags = entry.tags.length === 0 ? '' : ` #${entry.tags.join(' #')}`;
    return `[${entry.id}] ${flat(entry.title, 60)}：${flat(entry.content, MAX_ENTRY_CHARS)}${tags}`;
}
export function digestBody(value) {
    return value
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => !['已确认', '仍空白', '反例或争议', '怎么用'].includes(line))
        .join('\n')
        .replace(/\[[^\]\n]{1,80}\]/gu, '')
        .replace(/\s+/gu, '');
}
export function digestBodyLength(value) {
    return digestBody(value).length;
}
function compactLength(value) {
    return value.replace(/\s+/gu, '').length;
}
function scopedEntries(topic, knowledge) {
    const entries = knowledge.scan(20000).filter((entry) => entry.kind !== 'digest' || entry.supersededBy === undefined);
    if (topic.entryIds !== undefined && topic.entryIds.length > 0) {
        const want = new Set(topic.entryIds);
        return entries.filter((entry) => want.has(entry.id));
    }
    return entries.filter((entry) => entry.topicId === topic.id);
}
function baseLines(topic) {
    return [
        `主题：${topic.label}`,
        `系列：${topic.seriesLabel} / 领域：${topic.domain}`,
        `要回答：${topic.question}`,
        ...(topic.openQuestions.length === 0 ? [] : ['开放问题：', ...topic.openQuestions.map((item) => `- ${item}`)]),
    ];
}
function selectInput(topic, entries) {
    const raw = entries
        .filter((entry) => entry.kind !== 'digest')
        .sort((left, right) => left.at.localeCompare(right.at) || left.id.localeCompare(right.id));
    const oldDigest = entries
        .filter((entry) => entry.kind === 'digest')
        .sort((left, right) => right.at.localeCompare(left.at))[0];
    const chosen = [];
    const headFor = (count) => [...baseLines(topic), '', `需要整理的条目（${count} 条）：`];
    let used = headFor(0).join('\n').length + 64;
    if (oldDigest !== undefined) {
        const line = entryLine(oldDigest);
        if (used + line.length <= MAX_INPUT_CHARS && MAX_INPUT_ENTRIES >= 1) {
            chosen.push(oldDigest);
            used += line.length + 1;
        }
    }
    const rawBatch = [];
    for (const entry of raw) {
        const line = entryLine(entry);
        if (chosen.length >= MAX_INPUT_ENTRIES || used + line.length > MAX_INPUT_CHARS)
            break;
        chosen.push(entry);
        rawBatch.push(entry);
        used += line.length + 1;
    }
    const leftover = raw.slice(rawBatch.length);
    const context = [...headFor(chosen.length), ...chosen.map(entryLine)].join('\n');
    return {
        ...(oldDigest === undefined ? {} : { oldDigest }),
        rawBatch,
        chosen,
        leftover,
        context,
    };
}
function fallbackDraft(topic, rawBatch, sourceChars, gated) {
    const targetTotal = gated
        ? Math.max(1, Math.floor(sourceChars * LEARN_TOPIC_POLICY.digestCompressRatio) - 64)
        : LEARN_TOPIC_POLICY.digestContentMax;
    const per = Math.max(4, Math.floor(targetTotal / Math.max(1, rawBatch.length)));
    const lines = rawBatch.map((entry) => `- ${flat(entry.content, per)} [${entry.id}]`);
    const content = [
        '已确认',
        ...lines,
        '',
        '仍空白',
        '本地汇总兜底，空白待后续整理。',
        '',
        '反例或争议',
        '见下列原始条目。',
        '',
        '怎么用',
        '按条目编号回查原文。',
    ].join('\n');
    return {
        title: `${topic.label}（整理）`.slice(0, 60),
        content,
        tags: topic.tags.slice(0, 4),
        kind: 'digest',
    };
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
    async function ask(context, prompt, allowedIds) {
        let result;
        try {
            result = await deps.infer.run({
                purpose: 'learn',
                scope: OWNER_SCOPE,
                systemBlocks: [block('learn_digest.system', SYSTEM)],
                blocks: [
                    block('learn_digest.context', context),
                    block('learn_digest.prompt', prompt),
                ],
                temperature: 0.2,
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            tell(`主题整理调用失败：${message}`);
            return { ok: false, code: LEARN_ERROR.noModel, message };
        }
        if (!result.ok) {
            const noModel = result.reason === 'no-model';
            const message = noModel ? '没有可用的模型' : '模型队列已满，本次未学成';
            tell(`主题整理没跑成：${message}`);
            return { ok: false, code: noModel ? LEARN_ERROR.noModel : LEARN_ERROR.busy, message };
        }
        const parsed = parseDigest(result.text, allowedIds);
        if (parsed.kind === 'bad') {
            tell(`主题整理输出读不出来：${parsed.message}`);
            return { ok: false, code: LEARN_ERROR.unparseable, message: parsed.message };
        }
        return { ok: true, draft: parsed.draft, model: result.model === '' ? 'host' : result.model };
    }
    async function consolidate(topic) {
        const selected = selectInput(topic, scopedEntries(topic, deps.knowledge));
        const { rawBatch, chosen, leftover } = selected;
        if (rawBatch.length === 0) {
            if (selected.oldDigest !== undefined || topic.digestId !== undefined)
                return { ok: true, refs: [] };
            return { ok: false, refs: [], code: 'too-few', message: '不到两条，先不整理' };
        }
        if (chosen.length < 2)
            return { ok: false, refs: [], code: 'too-few', message: '不到两条，先不整理' };
        const sourceChars = rawBatch.reduce((sum, entry) => sum + compactLength(entry.content), 0);
        const gated = selected.oldDigest === undefined && sourceChars >= LEARN_TOPIC_POLICY.digestCompressMinSource;
        const maxChars = gated ? Math.max(1, Math.floor(sourceChars * LEARN_TOPIC_POLICY.digestCompressRatio)) : LEARN_TOPIC_POLICY.digestContentMax;
        const fits = (content) => !gated || digestBodyLength(content) <= maxChars;
        const allowedIds = new Set([
            ...chosen.map((entry) => entry.id),
            ...(selected.oldDigest?.sourceRefs ?? []),
        ]);
        const limitLine = gated
            ? `正文（不含四段小标题与 [条目id] 标记）不超过 ${maxChars} 字；本批原始条正文 ${sourceChars} 字。`
            : `正文不超过 ${LEARN_TOPIC_POLICY.digestContentMax} 字，宁短勿长。`;
        const prompt = [
            '只压缩上面这些条目；四段结构；每条结论带条目 id。只回 JSON。',
            limitLine,
            ...(leftover.length === 0 ? [] : [`本次只整理上面 ${chosen.length} 条；还有 ${leftover.length} 条留到下一批。`]),
        ].join('\n');
        const first = await ask(selected.context, prompt, allowedIds);
        if (!first.ok)
            return { ok: false, refs: [], code: first.code, message: first.message };
        let draft = first.draft;
        let model = first.model;
        if (!fits(draft.content)) {
            tell(`主题整理第一版偏长：${digestBodyLength(draft.content)} 字 / 上限 ${maxChars} 字，带上限重试一次`);
            const retryPrompt = [
                prompt,
                `上一版正文（去小标题与引用标记）${digestBodyLength(draft.content)} 字，超过上限 ${maxChars} 字。`,
                `只保留最有依据的结论，压到 ${maxChars} 字以内；仍四段、仍带条目 id、只回 JSON。`,
            ].join('\n');
            const second = await ask(selected.context, retryPrompt, allowedIds);
            if (second.ok && fits(second.draft.content)) {
                draft = second.draft;
                model = second.model;
            }
            else {
                const why = second.ok
                    ? `重试仍 ${digestBodyLength(second.draft.content)} 字`
                    : second.message;
                tell(`主题整理两次都没压进上限（${why}），用本地摘要兜底`);
                draft = fallbackDraft(topic, rawBatch, sourceChars, gated);
                model = FALLBACK_MODEL;
            }
        }
        const at = new Date(now()).toISOString();
        const refs = chosen.map((entry) => entry.id);
        const entry = deps.knowledge.applyDigest({
            digest: {
                ...draft,
                source: { kind: 'digest', name: `主题整理：${topic.label}`, at },
                focus: topic.question,
                topicId: topic.id,
                topicLabel: topic.label,
                seriesId: topic.seriesId,
                seriesLabel: topic.seriesLabel,
                domain: topic.domain,
                tags: [...topic.tags, ...draft.tags],
                distilledBy: model,
            },
            refs,
            batchId: `learn-digest-${Date.parse(at).toString(36)}`,
            at,
            note: `主题整理「${topic.label}」：${chosen.length} 条 → ${draft.title}`,
        });
        if (entry === undefined) {
            tell(`主题整理写不进库：「${topic.label}」`);
            return { ok: false, refs: [], code: LEARN_ERROR.storeUnavailable, message: '学问库写不进整理条' };
        }
        tell(`主题整理「${topic.label}」：${chosen.length} 条压成一篇${leftover.length === 0 ? '' : `（余 ${leftover.length} 条下批）`}`);
        try {
            deps.syncVectors?.();
        }
        catch {
        }
        return { ok: true, entry, refs };
    }
    return { consolidate };
}
