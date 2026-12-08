export function autoBackupDue(settings) {
    const { autoDays } = settings.current();
    if (autoDays <= 0)
        return false;
    const last = settings.lastAutoAt();
    if (last === undefined)
        return true;
    return Date.now() - Date.parse(last) >= autoDays * 24 * 60 * 60_000;
}
export function nextAutoBackupAt(settings, now = Date.now()) {
    const { autoDays } = settings.current();
    if (autoDays <= 0)
        return undefined;
    const last = settings.lastAutoAt();
    if (last === undefined)
        return now;
    const at = Date.parse(last);
    if (!Number.isFinite(at))
        return now;
    return at + autoDays * 24 * 60 * 60_000;
}
