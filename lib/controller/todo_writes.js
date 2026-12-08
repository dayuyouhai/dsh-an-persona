function applyOne(deps, kind, asked, run) {
    if (asked === 0)
        return { kind, asked: 0, changed: 0, failed: false };
    let changed = 0;
    try {
        changed = run();
    }
    catch (error) {
        deps.note(`待办${kind}写失败：${error instanceof Error ? error.message : String(error)}`, {
            todo: kind,
            asked,
            changed: 0,
            failed: true,
        });
        return { kind, asked, changed: 0, failed: true };
    }
    if (changed >= asked)
        return { kind, asked, changed, failed: false };
    deps.note(`待办${kind}只落了 ${changed}/${asked} 条`, { todo: kind, asked, changed });
    return { kind, asked, changed, failed: false };
}
export function applyTodoWrites(deps, writes) {
    return [
        applyOne(deps, 'settle', writes.settle.length, () => deps.settleTodos?.(writes.settle) ?? 0),
        applyOne(deps, 'draft', writes.draft.length, () => deps.draftTodos?.(writes.draft) ?? 0),
        applyOne(deps, 'confirm', writes.confirm.length, () => deps.confirmTodos?.(writes.confirm) ?? 0),
        applyOne(deps, 'ask', writes.ask.length, () => deps.askTodos?.(writes.ask) ?? 0),
        applyOne(deps, 'remind', writes.remind.length, () => deps.setDueTodos?.(writes.remind) ?? 0),
    ];
}
