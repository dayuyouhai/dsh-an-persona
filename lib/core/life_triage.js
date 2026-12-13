export const DECISION_LABEL = {
    advance: '推进',
    verify: '查证',
    connect: '连接',
    defer: '等待',
    complete: '做完',
    settle: '沉掉',
};
export const STATE_LABEL = {
    inbox: '待接管',
    active: '手上',
    waiting: '等回看',
    done: '刚完成',
    settled: '已沉',
    superseded: '已并入',
};
export const SOURCE_LABEL = {
    queue: '手边',
    mind: '念头',
    learn: '学问',
    chat: '对话',
};
export function isOpenState(state) {
    return state === 'inbox' || state === 'active' || state === 'waiting';
}
export function forcedDecision(c, now) {
    const last = Date.parse(c.lastTouchedAt);
    if (Number.isFinite(last) && now - last >= 7 * 86_400_000)
        return 'settle';
    if (c.reviewCount >= 3 && c.lastDecision === 'defer')
        return 'settle';
    return undefined;
}
export function nextReviewAfter(decision, now, explicit) {
    const at = explicit === undefined ? Number.NaN : Date.parse(explicit);
    if (Number.isFinite(at) && at > now)
        return new Date(at).toISOString();
    switch (decision) {
        case 'advance': return new Date(now + 24 * 60 * 60_000).toISOString();
        case 'verify': return new Date(now + 24 * 60 * 60_000).toISOString();
        case 'connect': return undefined;
        case 'defer': return new Date(now + 3 * 86_400_000).toISOString();
        case 'complete': return new Date(now + 24 * 60 * 60_000).toISOString();
        case 'settle': return undefined;
    }
}
