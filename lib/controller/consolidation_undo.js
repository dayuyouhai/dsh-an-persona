function reason(why) {
    const body = why.trim();
    return body === '' ? '' : `（${body}）`;
}
export function buildGrowthBlock(list, limit) {
    if (list.length === 0)
        return '';
    const full = limit !== undefined && list.length >= limit;
    return `\n\n【我自己长出来的性格（ungrow 填这里的 #编号，不要抄原文）】\n${list
        .map((item, index) => `#${index + 1} ${item.id}${reason(item.why)}`)
        .join('\n')}\n如果其中某条其实不是我的、或者跟现在的我打架了，把编号填进 growth.ungrow。` +
        (full ? `\n已经长到上限（${list.length}/${limit}）：这一批要是又看到新的一面，先从上面收回一条，腾出位置再长。` : '');
}
export function buildTermBlock(list, ta = 'Ta') {
    if (list.length === 0)
        return '';
    return `\n\n【${ta}让我这么叫过的称呼（unterm 填这里的 #编号，不要抄原文）】\n${list
        .map((item, index) => `#${index + 1} ${item.id}${reason(item.why)}`)
        .join('\n')}\n如果${ta}明确说不许再叫某个了、或者这个叫法我一开始就记错了，把编号填进 people.addressing.unterm。`;
}
export function buildSelfTermBlock(list, ta = 'Ta') {
    if (list.length === 0)
        return '';
    return `\n\n【${ta}怎么叫我的称呼（selfUnterm 填这里的 #编号，不要抄原文）】\n${list
        .map((item, index) => `#${index + 1} ${item.id}${reason(item.why)}`)
        .join('\n')}\n如果${ta}不许再这么叫我了，把编号填进 people.addressing.selfUnterm（不是 unterm）。`;
}
export function buildSelfRefBlock(list, ta = 'Ta') {
    if (list.length === 0)
        return '';
    return `\n\n【我自己的自称（selfRefUnterm 填这里的 #编号，不要抄原文）】\n${list
        .map((item, index) => `#${index + 1} ${item.id}${reason(item.why)}`)
        .join('\n')}\n如果${ta}不许我再这么自称了，把编号填进 people.addressing.selfRefUnterm（不是 selfUnterm/unterm）。`;
}
