import { MODULE_IDS } from './contracts/module.js';
const EMPTY = { disabled: [] };
function moduleId(value) {
    return typeof value === 'string' && MODULE_IDS.includes(value)
        ? value
        : undefined;
}
function orderMap(raw, phase) {
    if (raw === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw))
        return {};
    const source = raw[phase];
    if (source === undefined || source === null || typeof source !== 'object' || Array.isArray(source))
        return {};
    const out = {};
    for (const [id, value] of Object.entries(source)) {
        if (id.trim() === '' || typeof value !== 'number' || !Number.isFinite(value))
            continue;
        out[id] = value;
    }
    return out;
}
function promptOf(raw) {
    const system = orderMap(raw, 'system');
    const user = orderMap(raw, 'user');
    if (Object.keys(system).length === 0 && Object.keys(user).length === 0)
        return undefined;
    return {
        ...(Object.keys(system).length === 0 ? {} : { system }),
        ...(Object.keys(user).length === 0 ? {} : { user }),
    };
}
function textMap(raw) {
    if (raw === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw))
        return {};
    const out = {};
    for (const [id, value] of Object.entries(raw)) {
        if (id.trim() === '' || typeof value !== 'string' || value.trim() === '')
            continue;
        out[id] = value;
    }
    return out;
}
export function resolveModulesSettings(raw) {
    if (raw === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw))
        return EMPTY;
    const value = raw;
    const disabled = Array.isArray(value.disabled)
        ? [...new Set(value.disabled.map(moduleId).filter((id) => id !== undefined))]
        : [];
    const order = Array.isArray(value.order)
        ? [...new Set(value.order.map(moduleId).filter((id) => id !== undefined))]
        : [];
    const prompt = promptOf(value.prompt);
    const promptText = textMap(value.promptText);
    const promptDisabled = Array.isArray(value.promptDisabled)
        ? [...new Set(value.promptDisabled.filter((id) => typeof id === 'string' && id.trim() !== ''))]
        : [];
    return {
        disabled,
        ...(order.length === 0 ? {} : { order }),
        ...(prompt === undefined ? {} : { prompt }),
        ...(promptDisabled.length === 0 ? {} : { promptDisabled }),
        ...(Object.keys(promptText).length === 0 ? {} : { promptText }),
    };
}
export function createModulesSettings(store) {
    const current = () => resolveModulesSettings(store.read('modules'));
    return {
        current,
        save: (next) => {
            const disabled = [...new Set(next.disabled)];
            const order = next.order === undefined ? [] : [...new Set(next.order)];
            const promptDisabled = next.promptDisabled === undefined ? [] : [...new Set(next.promptDisabled)];
            const promptText = next.promptText === undefined ? {} : textMap(next.promptText);
            return store.save('modules', {
                disabled: disabled.sort(),
                ...(order.length === 0 ? {} : { order }),
                ...(next.prompt === undefined ? {} : { prompt: next.prompt }),
                ...(promptDisabled.length === 0 ? {} : { promptDisabled }),
                ...(Object.keys(promptText).length === 0 ? {} : { promptText }),
            });
        },
    };
}
