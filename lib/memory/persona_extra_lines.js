export function accentLines(entry) {
    return [
        `【腔调】${entry.label}。`,
        `声线：${entry.sound}`,
        `用词：${entry.vocabulary}`,
        `句尾：${entry.sentenceEnd}`,
        `不做：${entry.taboo}`,
        ...(entry.samples.length > 0 ? [`例句：${entry.samples.join(' / ')}`] : []),
    ];
}
export function stanceLines(entry) {
    const actions = entry.actions.map((action) => action.trim()).filter((action) => action !== '').join('；');
    return [
        `【要法】${entry.label}——${entry.summary}。`,
        `想要什么：${entry.want}`,
        `怕什么：${entry.fear}`,
        `看得见的做法：${actions}。`,
        `别演成：${entry.antiPattern}。`,
    ];
}
