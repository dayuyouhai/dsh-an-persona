export function chatIdsByTurn(turns) {
    const out = [];
    let current;
    for (const entry of turns) {
        if (entry.role === 'user') {
            current = [];
            out.push(current);
        }
        if (current !== undefined && typeof entry.id === 'string' && entry.id !== '')
            current.push(entry.id);
    }
    return out;
}
export function resolveSpans(drafts, turnEnds, chatTurns, range) {
    const total = turnEnds.length;
    const plan = drafts
        .map((draft, order) => {
        const anchor = draft.atTurn !== undefined && draft.atTurn <= total ? draft.atTurn : undefined;
        return { order, anchor };
    })
        .sort((left, right) => (left.anchor ?? total + 1) - (right.anchor ?? total + 1) || left.order - right.order);
    const spans = [];
    let cursorTurn = 0;
    let cursorAt = range.from;
    for (const item of plan) {
        const endTurn = item.anchor ?? total;
        const stamped = item.anchor === undefined ? range.to : turnEnds[item.anchor - 1];
        const at = stamped === undefined || stamped === '' ? range.to : stamped;
        const ids = [];
        for (let turn = cursorTurn; turn < endTurn; turn += 1) {
            for (const id of chatTurns[turn] ?? [])
                if (!ids.includes(id))
                    ids.push(id);
        }
        if (ids.length === 0 && endTurn > 0) {
            for (const id of chatTurns[endTurn - 1] ?? [])
                if (!ids.includes(id))
                    ids.push(id);
        }
        spans.push({ order: item.order, at, from: cursorAt, to: at, turns: Math.max(1, endTurn - cursorTurn), chatIds: ids });
        cursorTurn = Math.max(cursorTurn, endTurn);
        cursorAt = at;
    }
    spans.sort((left, right) => left.order - right.order);
    return spans.map(({ order: _order, ...span }) => span);
}
