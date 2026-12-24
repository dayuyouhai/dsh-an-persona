import { block } from '../../llm/prompt_blocks.js';
import { OWNER_SCOPE } from '../../core/scope.js';
const MAX_KEYWORD = 30;
const MAX_QUERY_UNITS = 6;
const MAX_FOCUS = 80;
const MAX_RECENT = 5;
const MAX_TOPICS = 4;
const MAX_THREADS = 3;
const SYSTEM = [
    '你要自己安排这一轮学什么，但题不能由最近学过什么决定。',
    '你手上有主题板：一轮只推进一个题；题必须是一个能收口的问题，不是「茶」「人生」这种领域词。',
    '先写「我为什么现在想学这个」（focus）：第一人称，具体到你想弄清的那一点，不要写「想了解更多」。',
    '再确定这一轮要用的关键词，最后决定用搜索还是本地文件夹。',
    '- search：用这个关键词联网搜索；',
    '- local：翻用户给你选的本地文件，挑没看过的文件；',
    '关键词写成一句能直接搜的自然问句；也可以写成 2–4 个具体关键词，但不要堆 6 个以上同义词、机制词或并列术语；',
    '关键词必须带上当前题标签里的一个具体术语（例如「辐射雾」），不要只用「这雾」「冬雾」这类泛称；总长不超过 30 字；',
    '搜索端对 6 个以上词堆最容易搜空；宁可写短问句，也不要把所有相关词都塞进去。',
    '例如写「辐射雾为什么日出后就散」，或「辐射雾 消散 太阳加热」，不要写「辐射雾 消散 太阳 加热 蒸发」。',
    'focus 要从当前主题的开放问题和最近事件摘要里长出来；不要因为最近学过什么就继续同一题。',
    '最近学过只用来避免重复，不是选题来源；不要写任务说明，也不要写「把结果整合成一篇」。',
].join('\n');
const GENERIC_TOPIC = /^(茶|人生|沟通|学习|知识|方法|工作|生活|心理|历史|科技)$/u;
function systemFor(input) {
    const keywordRule = input.allowInvent
        ? '关键词由你来想：优先写一句能直接搜的自然问句；也可以写 2–4 个具体关键词，必须带上当前题标签里的一个具体术语；不要堆 6 个以上词。focus 仍然要写。'
        : input.keyword !== undefined && input.keyword !== ''
            ? '固定关键词已经给了；不要另想，选 search 时就用它。focus 仍然要写。'
            : '本轮没有固定关键词；选 search 时没有词可搜，优先 local。focus 仍然要写。';
    const topicRule = input.topic !== undefined
        ? [
            `这一轮只推进「${input.topic.label}」，不要换题。`,
            `这题属于系列「${input.topic.seriesLabel}」/领域「${input.topic.domain}」，已经挖了 ${input.topic.depth}/${input.topic.depthBudget} 轮。`,
            ...(input.topic.usedQueries === undefined || input.topic.usedQueries.length === 0
                ? []
                : [`这题已经试过这些问法：${input.topic.usedQueries.join('、')}；这一轮换一个具体问法，不要重复。`]),
            '从它的开放问题里挑一个具体问题写 focus；不要把领域词当成这一题。',
            '只输出一个 JSON 对象：{"focus":"...","source":"search|local","keyword":"...","threadHeadId":"..."}，不要解释、不要代码块。',
        ].join('\n')
        : [
            '现在没有可推进的题。提出一个新题，要求能收口、有明确问题、有系列和领域。',
            '新题不能是领域词（例如「茶」本身），不能和现有 active 题同义；优先换领域/换系列。',
            '只输出一个 JSON 对象：{"focus":"...","source":"search|local","keyword":"...","threadHeadId":"...","newTopic":{"label":"...","question":"...","series":"...","domain":"...","tags":["..."],"openQuestions":["..."]}}，不要解释、不要代码块。',
        ].join('\n');
    const threadRule = (input.pendingThreads ?? []).length === 0
        ? []
        : [
            'context 里有「她在想、还没验证的事」，每条形如 [headId] 线索｜待验证：问题。',
            '这一轮的 focus 必须回答其中一个问题；关键词要能搜到它的答案，不要泛泛学这个领域。',
            '并在 JSON 里用 threadHeadId 原样写下那一条的 headId；不用它就别写这个字段。',
        ];
    return [SYSTEM, keywordRule, topicRule, ...threadRule].join('\n');
}
function cleanFocus(value) {
    if (typeof value !== 'string')
        return undefined;
    const text = value
        .replace(/^(focus|动机|理由)[:：]\s*/iu, '')
        .replace(/^["'“”‘’《》]+|["'“”‘’《》]+$/gu, '')
        .replace(/[。！？!?].*$/u, '')
        .trim()
        .slice(0, MAX_FOCUS);
    return text === '' ? undefined : text;
}
function cleanKeyword(value) {
    if (typeof value !== 'string')
        return undefined;
    const text = value
        .replace(/^关键词[:：]\s*/u, '')
        .replace(/^["'“”‘’《》]+|["'“”‘’《》]+$/gu, '')
        .replace(/[。！？!?].*$/u, '')
        .replace(/\r\n?/gu, '\n')
        .trim()
        .slice(0, MAX_KEYWORD);
    if (text === '' || text.includes('\n'))
        return undefined;
    const units = text.replace(/\s+/gu, ' ').trim().split(' ');
    if (units.length > MAX_QUERY_UNITS)
        return undefined;
    return units.join(' ');
}
function normalizeSource(value, sources) {
    if (typeof value !== 'string')
        return undefined;
    const text = value.trim().toLowerCase();
    const picked = text.includes('local') || text.includes('本地') || text.includes('文件夹')
        ? 'local'
        : text.includes('search') || text.includes('搜索')
            ? 'search'
            : undefined;
    return picked !== undefined && sources.includes(picked) ? picked : undefined;
}
function lines(values) {
    return values.map((item) => item.trim()).filter((item) => item !== '').slice(0, MAX_RECENT).map((item) => `- ${item}`);
}
function text(value, max) {
    return typeof value === 'string'
        ? value.replace(/\s+/gu, ' ').trim().slice(0, max)
        : '';
}
function tagsOf(value) {
    if (!Array.isArray(value))
        return [];
    const out = [];
    for (const item of value) {
        const tag = text(item, 12).replace(/\s+/gu, '');
        if (tag === '' || out.includes(tag))
            continue;
        out.push(tag);
        if (out.length >= 4)
            break;
    }
    return out;
}
function questionsOf(value) {
    if (!Array.isArray(value))
        return [];
    return value.map((item) => text(item, 80)).filter((item) => item !== '').slice(0, 3);
}
function cleanNewTopic(value) {
    if (typeof value !== 'object' || value === null)
        return undefined;
    const record = value;
    const label = text(record['label'], 40);
    const question = text(record['question'], 120);
    const series = text(record['series'] ?? record['seriesLabel'], 40);
    const domain = text(record['domain'], 20);
    if (label === '' || question === '' || series === '' || domain === '')
        return undefined;
    if (GENERIC_TOPIC.test(label) || label.length < 2 || question.length < 6)
        return undefined;
    return {
        label,
        question,
        series,
        domain,
        tags: tagsOf(record['tags']),
        openQuestions: questionsOf(record['openQuestions']),
    };
}
export function parseAutoLearnPlan(raw, sources, fallbackKeyword, allowInvent, needTopic = false, options) {
    const textValue = raw.replace(/```(?:json)?/giu, '').replace(/```/gu, '').trim();
    const start = textValue.indexOf('{');
    const end = textValue.lastIndexOf('}');
    let source;
    let keyword;
    let focus;
    let newTopic;
    let thread;
    if (start >= 0 && end > start) {
        try {
            const parsed = JSON.parse(textValue.slice(start, end + 1));
            source = parsed['source'];
            keyword = parsed['keyword'];
            focus = parsed['focus'];
            newTopic = parsed['newTopic'];
            thread = parsed['threadHeadId'];
        }
        catch {
        }
    }
    if (source === undefined)
        source = textValue.match(/"source"\s*:\s*"([^"]+)"/u)?.[1];
    if (keyword === undefined)
        keyword = textValue.match(/"keyword"\s*:\s*"([^"]+)"/u)?.[1];
    if (focus === undefined)
        focus = textValue.match(/"focus"\s*:\s*"([^"]+)"/u)?.[1];
    const picked = normalizeSource(source, sources);
    if (picked === undefined)
        return undefined;
    const why = cleanFocus(focus);
    const topic = needTopic ? cleanNewTopic(newTopic) : undefined;
    if (needTopic && topic === undefined)
        return undefined;
    const threadHeadId = typeof thread === 'string' && options?.allowedThreads?.has(thread) === true ? thread : undefined;
    if (picked === 'local') {
        return {
            source: 'local',
            ...(why === undefined ? {} : { focus: why }),
            ...(topic === undefined ? {} : { newTopic: topic }),
            ...(threadHeadId === undefined ? {} : { threadHeadId }),
        };
    }
    const invented = allowInvent ? cleanKeyword(keyword) : undefined;
    const finalKeyword = invented ?? fallbackKeyword;
    return {
        source: 'search',
        ...(finalKeyword === undefined ? {} : { keyword: finalKeyword }),
        ...(why === undefined ? {} : { focus: why }),
        ...(topic === undefined ? {} : { newTopic: topic }),
        ...(threadHeadId === undefined ? {} : { threadHeadId }),
    };
}
function topicBlock(topic) {
    return [
        `当前主题：${topic.label}`,
        `系列：${topic.seriesLabel} / 领域：${topic.domain}`,
        `深度：${topic.depth}/${topic.depthBudget} 轮；连续空页：${topic.stalled} 次`,
        `要回答：${topic.question}`,
        ...(topic.tags.length === 0 ? [] : [`标签：${topic.tags.join('、')}`]),
        ...(topic.openQuestions.length === 0 ? [] : ['开放问题：', ...topic.openQuestions.map((item) => `- ${item}`)]),
    ];
}
function activeBlock(topics) {
    if (topics.length === 0)
        return ['现有 active 主题：还没有。'];
    return [
        '现有 active 主题（新题不要和它们同义）：',
        ...topics.slice(0, MAX_TOPICS).map((topic) => `- ${topic.label}（${topic.seriesLabel} / ${topic.domain}，${topic.depth}/${topic.depthBudget}）`),
    ];
}
function keywordFromQuestion(question) {
    const quoted = question.match(/[「“"]([^」”"]{2,20})[」”"]/u)?.[1]?.trim();
    if (quoted !== undefined && quoted !== '')
        return quoted.slice(0, 30);
    return question === '' ? undefined : question.slice(0, 30);
}
export function keywordFromTopic(topic) {
    const questions = [...new Set([...topic.openQuestions, topic.question].map((item) => item.trim()).filter((item) => item !== ''))];
    for (const question of questions) {
        const word = keywordFromQuestion(question);
        if (word !== undefined && !topic.usedQueries.includes(word))
            return word;
    }
    const first = questions[0];
    const word = first === undefined ? undefined : keywordFromQuestion(first);
    if (word !== undefined)
        return word;
    const tag = topic.tags.map((item) => item.trim()).find((item) => item !== '');
    return tag === undefined ? undefined : tag.slice(0, 30);
}
export function fallbackFocus(source, keyword, topic) {
    const word = keyword?.trim() ?? '';
    if (source === 'search' && word !== '')
        return `我想弄清「${word}」，补上「${topic.label}」里的空白`;
    return `我想翻翻自己存的东西，看看能不能接上「${topic.label}」`;
}
export async function planAutoLearn(infer, input, hasSearchModel = false) {
    if (input.sources.length === 0)
        return undefined;
    const recentLearn = input.recentLearn.map((item) => item.trim()).filter((item) => item !== '').slice(0, MAX_RECENT);
    const recentFallback = input.hints.map((item) => item.trim()).filter((item) => item !== '').slice(0, MAX_RECENT);
    const activeTopics = Array.isArray(input.activeTopics) ? input.activeTopics : [];
    const blockedDomain = Array.isArray(input.blockedDomains) ? input.blockedDomains : [];
    const blockedSerie = Array.isArray(input.blockedSeries) ? input.blockedSeries : [];
    const threads = Array.isArray(input.pendingThreads) ? input.pendingThreads : [];
    const days = lines(input.days);
    const recent = recentLearn.length === 0 ? recentFallback.map((item) => `- ${item}`) : recentLearn.map((item) => `- ${item}`);
    const summary = (input.summary ?? '').trim();
    const context = [
        ...(summary === '' ? [] : [`最近摘要：${summary}`]),
        ...(days.length === 0 ? [] : ['最近事件摘要：', ...days]),
        recent.length === 0 ? '最近学过（只用来避免重复，不是选题来源）：还没有。' : `最近学过（只用来避免重复，不是选题来源）：\n${recent.join('\n')}`,
        ...(threads.length === 0
            ? []
            : [
                '她在想、还没验证的事（优先回答其中一个）：',
                ...threads.slice(0, MAX_THREADS).map((thread) => `- [${thread.headId}] ${thread.text}｜待验证：${thread.question}`),
            ]),
        ...(input.topic === undefined ? [] : topicBlock(input.topic)),
        ...(input.topic === undefined ? activeBlock(activeTopics) : []),
        ...(blockedDomain.length === 0 ? [] : [`本轮换题避开的领域：${blockedDomain.join('、')}`]),
        ...(blockedSerie.length === 0 ? [] : [`本轮换题避开的系列 id：${blockedSerie.join('、')}`]),
    ].join('\n');
    const task = [
        `可用来源：${input.sources.join(' / ')}`,
        input.keyword === undefined || input.keyword === ''
            ? '本轮固定关键词：没有。'
            : `本轮固定关键词：${input.keyword}`,
        input.folder === '' ? '本地文件夹：还没选。' : `本地文件夹：${input.folder}`,
    ].join('\n');
    const system = systemFor({ ...input, pendingThreads: threads });
    try {
        const result = await infer.run({
            purpose: 'learn_plan',
            scope: OWNER_SCOPE,
            systemBlocks: [block('learn_plan.system', system)],
            blocks: [
                block('learn_plan.context', context),
                block('learn_plan.prompt', `${task}\n先写 focus，再定关键词，再选来源；只回 JSON。`),
            ],
            temperature: 0.4,
            ...(hasSearchModel && input.sources.includes('search') ? { model: 'search' } : {}),
        });
        if (!result.ok)
            return undefined;
        const parsed = parseAutoLearnPlan(result.text, input.sources, input.keyword, input.allowInvent, input.needTopic, {
            ...(threads.length === 0
                ? {}
                : { allowedThreads: new Set(threads.map((thread) => thread.headId)) }),
        });
        return parsed === undefined
            ? undefined
            : { ...parsed, ...(result.model === '' ? {} : { model: result.model }) };
    }
    catch {
        return undefined;
    }
}
