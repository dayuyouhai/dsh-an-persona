import { localDateLabel, localTime } from '../../core/time.js';
function clip(value, max) {
    const flat = value.replace(/\s+/gu, ' ').trim();
    return flat.length <= max ? flat : `${flat.slice(0, max)}…`;
}
function clockOf(iso) {
    const text = localTime(iso);
    const cut = text.lastIndexOf(' ');
    return cut < 0 ? text : text.slice(cut + 1);
}
export function dayEventLines(events) {
    return events.map((event, index) => {
        const stance = event.stance === undefined || event.stance.trim() === '' ? '' : `；我的感受：${clip(event.stance, 80)}`;
        const entities = Array.isArray(event.entities) && event.entities.length > 0 ? `；关键词：${clip(event.entities.join('、'), 100)}` : '';
        return `#${index + 1} [${clockOf(event.at)}] ${clip(event.title, 60)}：${clip(event.what, 140)}${stance}${entities}`;
    }).join('\n');
}
export function buildDaySummaryPrompt(material) {
    const relation = material.date === material.today ? '今天' : '这一天';
    const session = material.session?.trim() ?? '';
    const mind = material.mind?.filter((line) => line.trim() !== '') ?? [];
    const newPeople = material.newPeople?.filter((line) => line.trim() !== '') ?? [];
    const moments = material.moments?.filter((line) => line.trim() !== '') ?? [];
    const life = material.life?.filter((line) => line.trim() !== '') ?? [];
    const island = material.island?.filter((line) => line.trim() !== '') ?? [];
    const system = [
        '你是一个在一天结束时回看当天的人。',
        '把给出的事件按时间先后分成 1–8 段；段数按事件密度自适应，不要固定凑四段。每段是一段连续发生的事，不是按小时机械切。',
        '用第一人称「我」写，只写材料里发生的事；不写感受、不评价、不编造材料里没有的人、话、动作。',
        '每段标题不超过 20 字；摘要 2–4 句、不超过 300 字；保留具体的人、话、动作，不要写成条目清单。',
        '材料里给了天气时，只当背景，可在开头自然带一句；不要单独写天气段，也不要写预报。',
        '所有事件编号必须恰好归到一段里：不许漏、不许重复；段按时间从早到晚。',
        'headline 用一句话概括这一天，不超过 30 字。',
        '每段再给 cues：6–12 个检索用关键词，每个 2–6 字；覆盖同义动作、口语叫法、上位类别、相关实体；以后换个词问这件事也能靠 cues 找到这一段；只写材料里出现过的事和词，不编新的人事物；不写泛词（聊天、说话、对话、事情、东西、心情、记录、内容、今天、昨天、早上、晚上之类）；不重复。',
        '输出严格 JSON：{"headline":"...","sections":[{"title":"...","summary":"...","events":[1,2],"cues":["..."]}]}。不要代码围栏，不要前后解释。',
    ].join('\n');
    const materialText = [
        `日期：${localDateLabel(material.date)}（${relation}）。`,
        ...(material.weather === undefined || material.weather.trim() === '' ? [] : [`天气：${material.weather.trim()}。`]),
        ...(session === '' ? [] : ['', '【前面聊到哪】', clip(session, 240)]),
        ...(mind.length === 0 ? [] : ['', '【今天冒出的念头】', ...mind.slice(0, 8).map((line) => `- ${clip(line, 100)}`)]),
        ...(newPeople.length === 0 ? [] : ['', '【今天新出现的人】', ...newPeople.slice(0, 6).map((line) => `- ${clip(line, 100)}`)]),
        ...(moments.length === 0 ? [] : ['', '【一起经过的瞬间】', ...moments.slice(0, 8).map((line) => `- ${clip(line, 100)}`)]),
        ...(life.length === 0 ? [] : ['', '【自己手上做的事】', ...life.slice(0, 8).map((line) => `- ${clip(line, 100)}`)]),
        ...(island.length === 0 ? [] : ['', '【今天岛上】', ...island.slice(0, 6).map((line) => `- ${clip(line, 100)}`)]),
        '',
        '【当天事件】',
        dayEventLines(material.events),
    ].join('\n');
    const instruction = `请把上面的事件分成 1–8 段，写成${relation}的本日摘要。只依据上面的材料；每段的 events 填事件编号；每段带 cues（只写检索词，不写进摘要正文）。`;
    return { system, material: materialText, prompt: instruction, user: `${materialText}\n\n${instruction}` };
}
export function buildDaySectionPrompt(material) {
    const relation = material.date === material.today ? '今天' : '这一天';
    const from = localTime(material.from);
    const to = localTime(material.to);
    const system = [
        '你是一个在聊天静下来之后，随手记下刚才那一段的人。',
        '只写给出的这一段时间，不回顾整天，也不替后面还没发生的事下结论。',
        '写成一段连续的事，不要按小时切、不要列条目、不要写待办。',
        '用第一人称「我」写，只写材料里发生的事；不写材料里没有的人、话、动作，不编造因果。',
        '标题不超过 20 字；摘要 2–4 句、不超过 300 字；保留具体的人、话、动作。',
        '材料里给了天气时，只当背景，可自然带一句；不要单独写天气。',
        '所有事件编号必须恰好归到这一条里：不许漏、不许重复。',
        '再给 cues：6–12 个检索用关键词，每个 2–6 字；覆盖同义动作、口语叫法、上位类别、相关实体；只写材料里出现过的事和词，不编新的人事物；不写泛词（聊天、说话、对话、事情、东西、心情、记录、内容、今天、昨天、早上、晚上之类）；不重复。',
        '输出严格 JSON：{"title":"...","summary":"...","events":[1,2],"cues":["..."]}。不要代码围栏，不要前后解释。',
    ].join('\n');
    const session = material.session?.trim() ?? '';
    const mind = material.mind?.filter((line) => line.trim() !== '') ?? [];
    const newPeople = material.newPeople?.filter((line) => line.trim() !== '') ?? [];
    const moments = material.moments?.filter((line) => line.trim() !== '') ?? [];
    const life = material.life?.filter((line) => line.trim() !== '') ?? [];
    const island = material.island?.filter((line) => line.trim() !== '') ?? [];
    const materialText = [
        `日期：${localDateLabel(material.date)}（${relation}）；这一段：${from}–${to}。`,
        ...(material.weather === undefined || material.weather.trim() === '' ? [] : [`天气：${material.weather.trim()}。`]),
        ...(session === '' ? [] : ['', '【前面聊到哪】', clip(session, 240)]),
        ...(mind.length === 0 ? [] : ['', '【这段时间冒出的念头】', ...mind.slice(0, 8).map((line) => `- ${clip(line, 100)}`)]),
        ...(newPeople.length === 0 ? [] : ['', '【这段时间新出现的人】', ...newPeople.slice(0, 6).map((line) => `- ${clip(line, 100)}`)]),
        ...(moments.length === 0 ? [] : ['', '【一起经过的瞬间】', ...moments.slice(0, 8).map((line) => `- ${clip(line, 100)}`)]),
        ...(life.length === 0 ? [] : ['', '【自己手上做的事】', ...life.slice(0, 8).map((line) => `- ${clip(line, 100)}`)]),
        ...(island.length === 0 ? [] : ['', '【今天岛上】', ...island.slice(0, 6).map((line) => `- ${clip(line, 100)}`)]),
        '',
        '【这一段的事件】',
        dayEventLines(material.events),
    ].join('\n');
    const instruction = '请把上面的事件收成这一段的本日摘要。只依据上面的材料；events 填事件编号；带 cues（只写检索词，不写进摘要正文）。';
    return { system, material: materialText, prompt: instruction, user: `${materialText}\n\n${instruction}` };
}
