const MAX_PART = 120;
function clip(text) {
    const flat = (text ?? '').replace(/\s+/gu, ' ').trim();
    return flat.length <= MAX_PART ? flat : `${flat.slice(0, MAX_PART)}…`;
}
export function statsLine(stats) {
    return `【我攒下的】学问 ${stats.knowledgeTotal} 条（今天学了 ${stats.knowledgeToday} 条）；日记 ${stats.diaryTotal} 篇；念头 ${stats.thoughtTotal} 条，想象 ${stats.imagineTotal} 条。`;
}
export function sessionLearnLines(items) {
    const rows = (items ?? []).filter((item) => item.title.trim() !== '' || item.content.trim() !== '');
    if (rows.length === 0)
        return [];
    return [
        '【这一会话用得上】',
        ...rows.map((item) => {
            const parts = [
                clip(item.content) === '' ? '' : `内容：${clip(item.content)}`,
                clip(item.insight) === '' ? '' : `心得：${clip(item.insight)}`,
                clip(item.idea) === '' ? '' : `想法：${clip(item.idea)}`,
                clip(item.usage) === '' ? '' : `用法：${clip(item.usage)}`,
            ].filter((part) => part !== '');
            return `- ${clip(item.title)}${parts.length === 0 ? '' : `：${parts.join('  ')}`}`;
        }),
    ];
}
