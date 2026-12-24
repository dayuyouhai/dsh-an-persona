function actionLine(action) {
    const params = action.parameters === undefined
        ? ''
        : `（参数：${Object.entries(action.parameters).map(([key, text]) => `${key} ${text}`).join('；')}）`;
    return `${action.name}：${action.description}${params}`;
}
export function capabilityLines(input) {
    const actions = input.actions ?? [];
    const can = ['说话或沉默'];
    if (input.lookup)
        can.push('查记忆');
    if (input.todo)
        can.push('记待办草稿', '记提醒草稿');
    if (input.learn)
        can.push('学材料（附件/网页/一段话）');
    if (input.web === true)
        can.push('查外面（网页）');
    const lines = [`【我这轮能做的】${can.join('；')}。`];
    if (actions.length === 0) {
        lines.push('【我这轮没有的】这一轮没有可调用的动作；他问嘴和记忆之外的事，就直说没有，不能替他办。');
    }
    else {
        lines.push('【我能用的动作】' + actions.map(actionLine).join('；') + '。', '要调用就输出 action 为 call 的 JSON；执行结果由代码回注到下一轮，成功与没做成都会写进【上一轮代码记的】，' +
            '没看到成功就别在回话里说办完。动作清单里没有的，一律做不了，也不许现编一个名字试。');
    }
    return lines;
}
