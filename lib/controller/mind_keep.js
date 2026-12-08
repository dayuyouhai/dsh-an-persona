export function keepMindAsGrowth(text, deps) {
    const entry = deps.mind
        .all()
        .find((item) => item.text === text &&
        item.supersededBy === undefined &&
        item.settledAt === undefined &&
        (item.kind === 'stance' || item.kind === 'thread'));
    if (entry === undefined)
        return { ok: false, code: 'not-found' };
    const added = deps.growth.add({
        text: entry.text.slice(0, 40),
        why: entry.why,
        refs: [entry.id],
        source: 'mind',
    });
    if (!added.ok)
        return { ok: false, code: added.error ?? 'keep-failed' };
    deps.mind.settle([entry.text]);
    return { ok: true, truncated: entry.text.length > 40 };
}
