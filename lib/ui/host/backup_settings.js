export const BACKUP_SETTINGS_DEFAULTS = {
    dir: '',
    autoDays: 7,
    keep: 10,
};
const AUTO_DAYS_MAX = 30;
const KEEP_MAX = 50;
function clampInt(value, min, max, fallback) {
    const n = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(n))
        return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
}
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function readLastAutoAt(raw) {
    return isRecord(raw) && typeof raw.lastAutoAt === 'string' && raw.lastAutoAt !== ''
        ? raw.lastAutoAt
        : undefined;
}
export function resolveBackupSettings(input) {
    const raw = isRecord(input) ? input : {};
    const dir = typeof raw.dir === 'string' ? raw.dir.trim() : BACKUP_SETTINGS_DEFAULTS.dir;
    return {
        dir,
        autoDays: clampInt(raw.autoDays, 0, AUTO_DAYS_MAX, BACKUP_SETTINGS_DEFAULTS.autoDays),
        keep: clampInt(raw.keep, 1, KEEP_MAX, BACKUP_SETTINGS_DEFAULTS.keep),
    };
}
export function createBackupSettingsStore(options) {
    const rawSection = options.settings.read('backup');
    let current = resolveBackupSettings(rawSection ?? options.fallback);
    let lastAutoAt = readLastAutoAt(rawSection);
    const section = () => {
        const raw = options.settings.read('backup');
        return isRecord(raw) ? raw : {};
    };
    const persist = (next) => {
        const value = { ...section(), ...next };
        if (lastAutoAt === undefined)
            delete value.lastAutoAt;
        else
            value.lastAutoAt = lastAutoAt;
        return options.settings.save('backup', value);
    };
    return {
        current: () => current,
        lastAutoAt: () => lastAutoAt,
        markAuto(at) {
            lastAutoAt = at;
            persist(current);
        },
        save(patch) {
            const raw = isRecord(patch) ? patch : {};
            const next = resolveBackupSettings({ ...current, ...raw });
            if (JSON.stringify(next) === JSON.stringify(current)) {
                return { ok: false, error: 'no-valid-field' };
            }
            const written = persist(next);
            if (written.ok)
                current = next;
            return written.ok ? { ok: true, settings: next } : { ok: false, error: written.error };
        },
    };
}
