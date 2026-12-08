const ACTION_LINE_MAX = 500;
function oneLine(text) {
    const flat = text.replace(/\s*\n+\s*/gu, ' ').trim();
    return flat.length > ACTION_LINE_MAX ? `${flat.slice(0, ACTION_LINE_MAX)}…` : flat;
}
export function buildReceipt(input) {
    return {
        turnId: input.turnId,
        at: new Date(input.at).toISOString(),
        lookup: input.lookup,
        todos: input.todos,
        actions: (input.actions ?? []).map((action) => ({
            name: action.name,
            ok: action.ok,
            line: oneLine(action.line),
        })),
        writes: {
            mind: input.mind ? 1 : 0,
            mark: input.mark ? 1 : 0,
            experience: input.experience,
            chat: input.chat,
        },
        attachments: { images: input.images, admitted: input.admitted },
    };
}
const TODO_LABEL = {
    settle: '待办收',
    draft: '待办草稿',
    confirm: '待办认',
    ask: '待办问',
    remind: '提醒',
};
const TODO_GAP = {
    settle: '那几条还挂着',
    draft: '时刻没落盘',
    confirm: '那几条还没转正',
    ask: '没记上问过',
    remind: '时刻没落盘',
};
export function receiptLines(receipt) {
    if (receipt === undefined)
        return [];
    const actions = receipt.actions ?? [];
    const actionLines = actions.map((action) => {
        const verdict = action.ok ? '成功' : '没做成';
        return `动作 ${action.name}：${verdict} —— ${action.line}`;
    });
    const gaps = receipt.todos
        .filter((item) => item.asked > 0 && item.changed < item.asked)
        .map((item) => {
        const failed = item.failed ? '（写失败）' : '';
        return `${TODO_LABEL[item.kind]}：请求 ${item.asked}，实际 ${item.changed}${failed} —— ${TODO_GAP[item.kind]}`;
    });
    if (actionLines.length === 0 && gaps.length === 0)
        return [];
    const tail = gaps.length > 0
        ? '- 上面标着还挂着的仍挂着；我上一轮如果说成了，以这里为准。'
        : '- 以上是代码实际记下的结果；我上一轮的说法与此不符时，以这里为准。';
    return [
        '【上一轮代码记的，不是我说的】',
        ...[...actionLines, ...gaps].map((line) => `- ${line}`),
        tail,
    ];
}
const RECEIPT_PREFIX = 'receipt:last:';
export function receiptKey(scope) {
    return `${RECEIPT_PREFIX}${scope}`;
}
export function createReceiptStore(ledger) {
    return {
        save: (scope, receipt) => {
            ledger.update(receiptKey(scope), () => receipt);
        },
        read: (scope) => ledger.read(receiptKey(scope)),
    };
}
