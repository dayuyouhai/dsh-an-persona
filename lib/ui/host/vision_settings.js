export const VISION_MAX_MB_MIN = 0.5;
export const VISION_MAX_MB_MAX = 8;
export const VISION_DEFAULTS = {
    model: { mode: 'follow', enabled: false, provider: '', model: '' },
    send: { maxMb: 2, autoCompress: true, fetchOriginal: true },
};
const clampMb = (value) => Math.min(VISION_MAX_MB_MAX, Math.max(VISION_MAX_MB_MIN, value));
export function resolveVisionSettings(raw) {
    const record = typeof raw === 'object' && raw !== null ? raw : {};
    const model = typeof record['model'] === 'object' && record['model'] !== null
        ? record['model']
        : {};
    const send = typeof record['send'] === 'object' && record['send'] !== null
        ? record['send']
        : {};
    const str = (value) => typeof value === 'string' ? value.slice(0, 200).trim() : '';
    const num = (value) => typeof value === 'number' && Number.isFinite(value) ? value : undefined;
    const bool = (value) => (typeof value === 'boolean' ? value : undefined);
    const mode = model['mode'] === 'custom' ? 'custom' : 'follow';
    const provider = str(model['provider']);
    const modelName = str(model['model']);
    const maxMb = clampMb(num(send['maxMb']) ?? VISION_DEFAULTS.send.maxMb);
    const autoCompress = bool(send['autoCompress']) ?? VISION_DEFAULTS.send.autoCompress;
    const fetchOriginal = bool(send['fetchOriginal']) ?? VISION_DEFAULTS.send.fetchOriginal;
    return {
        model: {
            mode,
            enabled: mode === 'custom',
            provider,
            model: modelName,
        },
        send: { maxMb, autoCompress, fetchOriginal },
    };
}
export function resolveVisionModelTarget(settings) {
    const model = settings.model;
    if (model.mode !== 'custom')
        return undefined;
    const provider = model.provider.trim();
    const name = model.model.trim();
    if (provider === '' || name === '')
        return undefined;
    return { provider, model: name };
}
export function visionMaxBytes(settings) {
    return Math.round(settings.send.maxMb * 1024 * 1024);
}
export function createVisionSettingsStore(options) {
    const fallback = options.fallback ?? VISION_DEFAULTS;
    let current = resolveVisionSettings(options.settings.read('vision') ?? fallback);
    return {
        current: () => current,
        visionModel: () => resolveVisionModelTarget(current),
        save(patch) {
            const raw = typeof patch === 'object' && patch !== null && !Array.isArray(patch)
                ? patch
                : {};
            const part = (key) => {
                const value = raw[key];
                return typeof value === 'object' && value !== null && !Array.isArray(value)
                    ? value
                    : {};
            };
            const next = resolveVisionSettings({
                model: { ...current.model, ...part('model') },
                send: { ...current.send, ...part('send') },
            });
            if (JSON.stringify(next) === JSON.stringify(current)) {
                return { ok: false, error: 'no-valid-field' };
            }
            const written = options.settings.save('vision', next);
            if (written.ok)
                current = next;
            return written.ok ? { ok: true, settings: next } : { ok: false, error: written.error };
        },
    };
}
