import { LOOKUP_ENTRIES } from './capability_entries_lookup.js';
import { SELF_ENTRIES } from './capability_entries_self.js';
export const CAPABILITY_ENTRIES = [...SELF_ENTRIES, ...LOOKUP_ENTRIES];
export const HOT_CAPABILITIES = [
    'say.send',
    'say.emoji',
    'mind.diary',
    'flow.order',
    'messages.notdiary',
    'speakable.judge',
    'claim.gate',
    'output.json',
    'output.no-tool',
    'why.rule',
    'experience.note',
    'life.state',
    'lookup.catalog',
    'lookup.capability',
    'lookup.how',
    'lookup.reply',
    'recall.float',
    'recall.already',
    'recall.link',
    'recall.word',
    'lookup.think',
    'learn.material',
    'todo.intake',
    'todo.exit',
    'hands.actions',
    'hands.none',
    'truth.receipt',
    'action.callback',
    'identity.claim',
];
export const WARM_TRIGGERS = {
    'mark.hit': ['搞定', '办完', '就这样', '成了', '结束了', '到此为止'],
    'mind.kinds': ['念头', '想不通', '琢磨', '理一理'],
    'mind.imagine': ['想象', '如果', '突然想到', '天马行空'],
    'bridge.imagine': ['突然想到', '跑题', '岔开'],
    'experience.array': ['两条', '同时记', '两件'],
    'lookup.chat': ['原话', '说过', '那句话', '上次说'],
    'lookup.events': ['后来', '进展', '那件事', '结果'],
    'lookup.self': ['我怎么想', '关系', '心情', '感受'],
    'lookup.person': ['他这个人', '印象', '叫我', '称呼'],
    'lookup.mind': ['念头', '想过', '线索'],
    'lookup.file': ['图片', '照片', '文件', '附件', '截图'],
    'lookup.learn': ['学过', '学没学', '学问'],
    'lookup.summary': ['今天早上', '昨晚', '哪天聊', '聊过什么', '会话摘要', '日摘要'],
    'lookup.records': ['日记', '日摘要', '日段', '会话摘要'],
    'todo.settle': ['办完', '办完了', '不用记', '不用了', '撤掉', '关掉', '取消了'],
};
export const HINT_LIMIT = 3;
export function capabilityHints(text, limit = HINT_LIMIT) {
    const said = text.trim().toLowerCase();
    if (said === '')
        return [];
    const hits = [];
    for (const entry of CAPABILITY_ENTRIES) {
        const words = WARM_TRIGGERS[entry.id];
        if (words === undefined)
            continue;
        const score = words.filter((word) => said.includes(word.toLowerCase())).length;
        if (score > 0)
            hits.push({ entry, score });
    }
    if (hits.length === 0)
        return [];
    hits.sort((left, right) => right.score - left.score);
    return [
        '【这轮可能用得上】',
        ...hits.slice(0, Math.max(1, limit)).map((hit) => {
            const how = hit.entry.brief === ''
                ? hit.entry.detail.join('；')
                : hit.entry.brief.replace(/\n/g, ' ');
            return `- ${hit.entry.name}：${how}`;
        }),
    ];
}
export function capabilityEntry(id) {
    const hit = CAPABILITY_ENTRIES.find((entry) => entry.id === id);
    if (hit === undefined)
        throw new Error(`能力表缺条目：${id}`);
    return hit;
}
export function capabilityText(id) {
    return capabilityEntry(id).brief;
}
export function capabilityLines(id) {
    return capabilityText(id).split('\n');
}
export function capabilityRecordLine() {
    const labels = CAPABILITY_ENTRIES.flatMap((entry) => (entry.recordLabel === undefined ? [] : [entry.recordLabel]));
    return capabilityText('lookup.catalog').replace('{scopes}', labels.join('、'));
}
export function capabilityDirectory() {
    return CAPABILITY_ENTRIES.map((entry) => `${entry.id}｜${entry.name}：${entry.when}`);
}
export function searchCapabilities(query, limit) {
    const needles = query
        .trim()
        .toLowerCase()
        .split(/[\s,，、;；/]+/u)
        .filter((piece) => piece !== '');
    if (needles.length === 0)
        return [];
    const haystack = (entry) => [entry.id, entry.name, entry.when, entry.brief, ...entry.detail].join('\n').toLowerCase();
    return CAPABILITY_ENTRIES.filter((entry) => {
        const hay = haystack(entry);
        return needles.some((needle) => hay.includes(needle));
    }).slice(0, Math.max(1, limit));
}
