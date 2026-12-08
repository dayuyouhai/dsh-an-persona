const EMPTY = { disabled: [] };
export function resolveControlSettings(raw) {
    if (raw === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw))
        return EMPTY;
    const value = raw;
    if (!Array.isArray(value.disabled))
        return EMPTY;
    const disabled = value.disabled.filter((item) => typeof item === 'string' && item.trim() !== '');
    return disabled.length === 0 ? EMPTY : { disabled: Array.from(new Set(disabled)) };
}
export function createControlSettings(store) {
    const current = () => resolveControlSettings(store.read('control'));
    return {
        current,
        enabled: (id) => !current().disabled.includes(id),
        setEnabled: (id, enabled) => {
            const disabled = new Set(current().disabled);
            if (enabled)
                disabled.delete(id);
            else
                disabled.add(id);
            const result = store.save('control', { disabled: Array.from(disabled).sort() });
            return result.ok ? { ok: true } : { ok: false, error: result.error ?? 'save-failed' };
        },
    };
}
