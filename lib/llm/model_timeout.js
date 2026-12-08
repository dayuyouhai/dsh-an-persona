import { LOCAL_IDLE_TIMEOUT_SECONDS } from '../config/model_settings.js';
export const LOCAL_IDLE_TIMEOUT_MS = LOCAL_IDLE_TIMEOUT_SECONDS.def * 1_000;
export const REMOTE_IDLE_TIMEOUT_MS = 20_000;
const LOCAL_PROVIDER_IDS = new Set([
    'qw',
    'bd',
    'ollama',
    'llama-cpp',
    'lmstudio',
]);
function providerId(provider) {
    return provider.startsWith('modlens-') ? provider.slice('modlens-'.length) : provider;
}
export function isLocalModel(selection) {
    if (selection.local === true)
        return true;
    if (selection.local === false)
        return false;
    const provider = (selection.provider ?? '').trim().toLowerCase();
    if (provider !== '' && LOCAL_PROVIDER_IDS.has(providerId(provider)))
        return true;
    const model = (selection.model ?? '').trim().toLowerCase();
    return model.endsWith('.gguf') || /:\d+b\b/u.test(model);
}
export function idleTimeoutForModel(selection, localIdleTimeoutMs) {
    if (!isLocalModel(selection))
        return REMOTE_IDLE_TIMEOUT_MS;
    if (typeof localIdleTimeoutMs === 'number' && Number.isFinite(localIdleTimeoutMs) && localIdleTimeoutMs > 0) {
        return localIdleTimeoutMs;
    }
    return LOCAL_IDLE_TIMEOUT_MS;
}
