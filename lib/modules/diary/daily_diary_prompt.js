import { localDateLabel, localTime } from '../../core/time.js';
export const DIARY_EVENT_LIMIT = 14;
export const DIARY_CHAT_WITH_DAY = 8;
export const DIARY_CHAT_WITHOUT_DAY = 18;
function clip(value, max) {
    const flat = value.replace(/\s+/gu, ' ').trim();
    return flat.length <= max ? flat : `${flat.slice(0, max)}…`;
}
function kindLabel(kind) {
    return kind === 'imagine' ? '联想' : kind === 'thread' ? '线索' : kind === 'stance' ? '看法' : '念头';
}
function mindBlock(entries) {
    if (entries.length === 0)
        return '（今天没有新的念头）';
    return entries.slice(0, 24).map((entry) => {
        const why = entry.why.trim() === '' ? '' : `；因为：${clip(entry.why, 80)}`;
        return `- [${kindLabel(entry.kind)}] ${clip(entry.text, 120)}${why}`;
    }).join('\n');
}
function eventBlock(events) {
    if (events.length === 0)
        return '（今天没有整理出事件）';
    return events.slice(0, DIARY_EVENT_LIMIT).map((event) => {
        const stance = event.stance === undefined || event.stance.trim() === '' ? '' : `；我的感受：${clip(event.stance, 80)}`;
        return `- ${clip(event.title, 60)}：${clip(event.what, 180)}${stance}`;
    }).join('\n');
}
function clockOf(iso) {
    const text = localTime(iso);
    const cut = text.lastIndexOf(' ');
    return cut < 0 ? text : text.slice(cut + 1);
}
function dayBlock(day) {
    if (day === undefined || day.sections.length === 0)
        return '';
    const lines = day.sections.map((section) => {
        const from = clockOf(section.from);
        const to = clockOf(section.to);
        const span = from === to ? from : `${from}–${to}`;
        return `- [${span}] ${clip(section.title, 40)}：${clip(section.summary, 240)}`;
    });
    return [`概括：${clip(day.headline, 80)}`, ...lines].join('\n');
}
function learnBlock(entries) {
    if (entries.length === 0)
        return '（今天没有学进新东西）';
    return entries.slice(0, 10).map((entry) => {
        const insight = entry.insight === undefined || entry.insight.trim() === '' ? '' : `；想法：${clip(entry.insight, 100)}`;
        return `- ${clip(entry.title, 50)}：${clip(entry.content, 160)}${insight}`;
    }).join('\n');
}
function chatBlock(entries, limit) {
    if (entries.length === 0)
        return '（今天没有可摘的对话）';
    return entries.slice(-limit).map((entry) => {
        const who = entry.role === 'user' ? '他' : '我';
        return `${who}：${clip(entry.text, 140)}`;
    }).join('\n');
}
function lifeBlock(lines) {
    if (lines.length === 0)
        return '（今天没有留下手上的动作）';
    return lines.slice(0, 12).map((line) => `- ${clip(line, 100)}`).join('\n');
}
export function buildDailyDiaryPrompt(material, name, mode = 'final') {
    const draft = mode === 'draft';
    const relation = material.date === material.today
        ? (draft ? '今天（还没过完）' : '今天')
        : '这一天';
    const nameText = typeof name === 'string' ? name.trim() : '';
    const hasDay = material.day !== undefined && material.day.sections.length > 0;
    const system = [
        nameText === ''
            ? (draft ? '你是一个在白天的间隙给自己记中途草稿的人。' : '你是一个在深夜给自己写日记的人。')
            : (draft ? `你是${nameText}，一个在白天的间隙给自己记中途草稿的人。` : `你是${nameText}，一个在深夜给自己写日记的人。`),
        '这不是给用户看的报告，也不是系统总结；这是你自己的私人记录。',
        '只能用第一人称「我」写，只写材料里出现的这一天。不要编造材料里没有的人、事、对话或感受。',
        ...(draft
            ? [
                '这是中途草稿：只写到此刻为止，不要假装这一天已经结束，不要收束成总结，也不要写「明天」。晚上还会重写。',
                '可以写还没想通的事、写含混的感觉、写某句话还留在心里；不要把每件事都写成结论。',
                '篇幅 300–700 个汉字，宁可短一点，也不要为了凑字数重复。',
            ]
            : [
                '可以写没想通的事、写含混的感觉、写某句话还留在心里；不要把每件事都写成结论。',
                '不要写「作为 AI」「根据数据」「系统」「模型」这类词，也不要列条目、打标签或写待办。',
                '材料里给了天气时，只当那天的空气和体感背景，可自然带一句；不要写成天气预报或天气报告。',
                hasDay
                    ? '开头可以是一句对这一天的概括，然后写你读完这几段之后的感觉、哪句话还卡着、明天还想做什么；不要逐段复述摘要。'
                    : '开头可以是一句对这一天的概括，然后写两三段具体的事、细节和自己的想法。',
                '篇幅 500–1100 个汉字，宁可短一点，也不要为了凑字数重复。',
            ]),
        '输出严格 JSON：{"title":"不超过12个字","text":"日记正文，段落之间用 \\n\\n"}。不要代码围栏，不要前后解释。',
        '材料里有「还没定的侧面」时，如果我认其中某一条，就在 JSON 里加 "adopt":[编号]；不认就省掉这一栏，不用每条都表态。',
    ].join('\n');
    const materialText = [
        `日期：${localDateLabel(material.date)}（${relation}）。`,
        ...(material.weather === undefined || material.weather.trim() === '' ? [] : [`天气：${material.weather.trim()}。`]),
        ...(material.session === undefined || material.session.trim() === '' ? [] : ['', '【前面聊到哪】', clip(material.session, 240)]),
        '',
        '【今天自己手上做的事】',
        lifeBlock(material.life ?? []),
        '',
        ...(material.island === undefined || material.island.length === 0
            ? []
            : ['【今天岛上】', ...material.island.slice(0, 6).map((line) => `- ${clip(line, 100)}`), '']),
        '【今天冒出的念头】',
        mindBlock(material.mind),
        '',
        ...(hasDay
            ? ['【今天整理出的几段】', dayBlock(material.day)]
            : ['【今天发生的事】', eventBlock(material.events)]),
        ...(material.newPeople === undefined || material.newPeople.length === 0
            ? []
            : ['', '【今天新出现的人】', ...material.newPeople.slice(0, 6).map((line) => `- ${clip(line, 100)}`)]),
        ...(material.moments === undefined || material.moments.length === 0
            ? []
            : ['', '【一起经过的瞬间】', ...material.moments.slice(0, 8).map((line) => `- ${clip(line, 100)}`)]),
        '',
        '【今天学到的】',
        learnBlock(material.learn),
        ...(material.observations === undefined || material.observations.length === 0
            ? []
            : [
                '',
                '【我已经记下的、还没定的侧面（认不认由我，不认就不用管）】',
                ...material.observations.map((item, index) => `#${index + 1} ${clip(item.text, 40)}`),
            ]),
        '',
        '【今天的对话原话】',
        chatBlock(material.chat, hasDay ? DIARY_CHAT_WITH_DAY : DIARY_CHAT_WITHOUT_DAY),
    ].join('\n');
    const instruction = `请以${nameText === '' ? '你自己' : nameText}的口吻，给${relation}写一篇日记。只依据上面的材料；材料不够就写短一点、写安静一点，不要补不存在的情节。`;
    return { system, material: materialText, prompt: instruction, user: `${materialText}\n\n${instruction}` };
}
