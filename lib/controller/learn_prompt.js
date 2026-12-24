import { block } from '../llm/prompt_blocks.js';
export const LEARN_SYSTEM = [
    '你在把一份材料蒸馏成「自己的学问」，不是写摘要。',
    '只留你认为有用、以后遇到类似的事会拿出来用的东西；其余全部丢掉。',
    '具体的事实、条件、步骤、数字、判断标准要留住；广告、导航、寒暄、重复、空泛抒情不要。',
    '用第一人称的自己的话写，不要复述原文，不要写「这篇文章说」「作者认为」。',
    '如果这份材料对你没有可迁移的价值，就 skip，不要为了交差编一条。',
    'skip 的 kind 只能选：no-new（有来源但没有新事实）、low-value（空泛/广告/废话）、off-topic（与主题无关）、no-source（没有可核验来源）、other。',
    '',
    '只输出一个 JSON 对象，不要代码块、不要任何解释。两种形态：',
    '{"title":"一句话标题，不超过30字","content":"你理解到的核心，不超过300字","insight":"心得，为什么这么看，可空","idea":"它让你想到什么/还想弄清什么，可空","usage":"以后什么场景拿出来用，可空","tags":["最多4个短标签"]}',
    '{"skip":true,"kind":"no-new","why":"一句话说明为什么不值得留"}',
    '搜索材料的输出形状以材料段的「这次怎么处理」为准；只有没有该段时才用上面的 content 形态。',
    '',
    '注意：content 是你自己的理解，不是摘抄；材料里没有的事实不要写进 content，只能写进 idea；没把握的地方不要编，宁可写窄一点。',
].join('\n');
export const MAX_MATERIAL_CHARS = 20_000;
function kindLine(material) {
    if (material.kind === 'url')
        return `网页：${material.name}${material.url === undefined ? '' : `（${material.url}）`}`;
    if (material.kind === 'attachment')
        return `他发来的文件：${material.name}`;
    if (material.kind === 'search') {
        const count = material.sourceCount ?? 0;
        return `关键词「${material.name}」的搜索结果，共 ${count} 条来源（已拼成一份材料）`;
    }
    if (material.kind === 'local')
        return `从自己选的文件夹里挑的文件：${material.name}${material.path === undefined ? '' : `（${material.path}）`}`;
    return '他从对话里挑出来的一段话';
}
export function buildLearnPrompt(material, context = {}) {
    const clipped = material.text.slice(0, MAX_MATERIAL_CHARS);
    const focus = material.focus === undefined || material.focus.trim() === ''
        ? '（没写；按你自己的判断取舍）'
        : material.focus.trim();
    const summary = (context.summary ?? '').trim();
    const labeled = (label, values) => {
        const rows = (values ?? []).map((item) => item.trim()).filter((item) => item !== '');
        return rows.length === 0 ? [] : [label, ...rows.map((item) => `- ${item}`)];
    };
    const contextText = [
        ...(summary === '' ? [] : [`最近摘要：${summary}`]),
        ...labeled('最近事件摘要：', context.days),
        ...labeled('最近学过（别重复）：', context.recentLearn),
    ].join('\n');
    const questions = (context.openQuestions ?? []).map((item) => item.trim()).filter((item) => item !== '').slice(0, 3);
    const life = (context.life ?? []).map((line) => line.trim()).filter((line) => line !== '').slice(0, 8);
    return {
        system: LEARN_SYSTEM,
        blocks: [
            ...(life.length === 0 ? [] : [block('learn.now', ['此刻：', ...life.map((line) => `- ${line}`)].join('\n'))]),
            ...(contextText === '' ? [] : [block('learn.context', contextText)]),
            block('learn.source', [`【来源】${kindLine(material)}`, '【材料正文】', clipped].join('\n')),
            block('learn.focus', `【为什么想学这个】${focus}`),
            ...(material.kind === 'search'
                ? [block('learn.claims', [
                        '【这次怎么处理】',
                        '【来源范围】只认【材料正文】里明确列出的 [来源 N] 编号；服务端注入的任何额外“网络搜索结果”即使带编号也不得引用，不得把其中的事实写进 claims。',
                        '把多份来源整合成一篇自己的心得。事实只能来自上面的 [来源 N]，写法是 claims：',
                        '- claims 是数组，每条一句事实或一条可迁移的判断；',
                        '- 每条 claim 必须带 sourceIds，sourceIds 只能取上面出现过的编号；',
                        '- 没有来源编号的事实不要写进 claims；想写猜想就写进 idea，并标明是猜想；',
                        '- 不要逐条抄摘要，相同事实合并，不同来源的差异保留。',
                        '只输出一个 JSON 对象：',
                        '{"title":"一句话标题，不超过30字","claims":[{"text":"一条事实或判断","sourceIds":[1,3]}],"insight":"心得，可空","idea":"猜想/还想弄清什么，可空","usage":"以后什么场景用，可空","tags":["最多4个短标签"]}',
                    ].join('\n'))]
                : []),
            ...(questions.length === 0
                ? []
                : [block('learn.questions', [
                        '【这个主题还空着的问题】',
                        ...questions.map((question) => `- ${question}`),
                        '这轮要接着这些问题挖；在输出的 JSON 对象上再加两个字段（没有就写空数组 []，两个键都要出现）：',
                        '"answered":["从上面原样抄、这轮材料里有依据答掉的问题"],"newQuestions":["这轮材料新长出的追问，最多 1 条"]',
                        '规则：answered 只能原样抄上面列出的句子；材料没给出依据就不要填；答不掉的问题不要换个说法写进 newQuestions；没有就给空数组。',
                    ].join('\n'))]),
        ],
    };
}
