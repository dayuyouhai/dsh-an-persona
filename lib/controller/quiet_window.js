export function speakQuietOf(life, wake) {
    return {
        enabled: life.quietEnabled,
        from: life.quietFrom,
        to: life.quietTo,
        cooldownMinutes: wake.speakCooldownMinutes,
    };
}
function clockMinutes(value) {
    const match = /^(?:[01]\d|2[0-3]):[0-5]\d$/u.exec(value.trim());
    if (match === null)
        return undefined;
    const [hour, minute] = value.split(':').map(Number);
    return (hour ?? 0) * 60 + (minute ?? 0);
}
export function inQuietWindow(at, window) {
    if (!window.enabled)
        return false;
    const start = clockMinutes(window.from);
    const end = clockMinutes(window.to);
    if (start === undefined || end === undefined || start === end)
        return false;
    const date = new Date(at);
    const minutes = date.getHours() * 60 + date.getMinutes();
    return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}
export function speakCooldownUntil(input) {
    if (input.lastSpokeAt === undefined || input.replied)
        return undefined;
    if (input.quiet.cooldownMinutes <= 0)
        return undefined;
    const spokeAt = Date.parse(input.lastSpokeAt);
    if (!Number.isFinite(spokeAt))
        return undefined;
    const factor = inQuietWindow(spokeAt, input.quiet) ? 2 : 1;
    const until = spokeAt + input.quiet.cooldownMinutes * factor * 60_000;
    return input.now < until ? until : undefined;
}
