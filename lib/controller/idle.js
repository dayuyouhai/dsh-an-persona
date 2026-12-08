export function createIdleGate(deps) {
    const now = deps.now ?? (() => Date.now());
    return () => {
        const last = deps.lastTalkAt();
        if (last === undefined)
            return true;
        const at = Date.parse(last);
        if (!Number.isFinite(at))
            return false;
        const quietMs = Math.max(0, now() - at);
        return quietMs >= Math.max(0, deps.idleMinutes()) * 60_000;
    };
}
export function createChatIdleGate(chat, settings, now) {
    return createIdleGate({
        lastTalkAt: () => chat.recent(1)[0]?.at,
        idleMinutes: () => settings.current().idleMinutes,
        ...(now === undefined ? {} : { now }),
    });
}
