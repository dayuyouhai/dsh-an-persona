import { resolveModulesSettings } from '../settings.js';
export const LOCKED_PROMPT_IDS = [
    'chat.opening',
    'chat.situation',
    'chat.history',
    'chat.current',
    'chat.files',
    'chat.images',
];
function locked(id) {
    return id.startsWith('kernel.') || LOCKED_PROMPT_IDS.includes(id);
}
function phaseOf(slot) {
    return slot === 'system' ? 'system' : 'user';
}
export function createPromptAdmin(store, blocks) {
    const byId = new Map(blocks.map((block) => [block.id, block]));
    const save = (next) => {
        const result = store.save('modules', {
            disabled: [...next.disabled].sort(),
            ...(next.order === undefined ? {} : { order: next.order }),
            ...(next.prompt === undefined ? {} : { prompt: next.prompt }),
            ...(next.promptDisabled === undefined || next.promptDisabled.length === 0
                ? {}
                : { promptDisabled: [...next.promptDisabled] }),
            ...(next.promptText === undefined || Object.keys(next.promptText).length === 0
                ? {}
                : { promptText: next.promptText }),
        });
        return result.ok ? { ok: true, applied: true } : { ok: false, error: 'save-failed' };
    };
    const setOrders = (phase, rows) => {
        if (phase !== 'system' && phase !== 'user')
            return { ok: false, error: 'bad-phase' };
        for (const row of rows) {
            const block = byId.get(row.id);
            if (block === undefined)
                return { ok: false, error: 'unknown-section' };
            if (phaseOf(block.slot) !== phase)
                return { ok: false, error: 'bad-phase' };
            if (locked(row.id))
                return { ok: false, error: 'locked-section' };
            if (!Number.isFinite(row.order))
                return { ok: false, error: 'unknown-section' };
        }
        const current = resolveModulesSettings(store.read('modules'));
        const next = { ...(current.prompt?.[phase] ?? {}) };
        for (const row of rows)
            next[row.id] = row.order;
        return save({
            disabled: current.disabled,
            ...(current.order === undefined ? {} : { order: current.order }),
            prompt: { ...(current.prompt ?? {}), [phase]: next },
            ...(current.promptDisabled === undefined ? {} : { promptDisabled: current.promptDisabled }),
            ...(current.promptText === undefined ? {} : { promptText: current.promptText }),
        });
    };
    return {
        setOrders,
        setOrder: (phase, id, order) => setOrders(phase, [{ id, order }]),
        setEnabled: (id, enabled) => {
            const block = byId.get(id);
            if (block === undefined)
                return { ok: false, error: 'unknown-section' };
            if (locked(id))
                return { ok: false, error: 'locked-section' };
            const current = resolveModulesSettings(store.read('modules'));
            const disabled = new Set(current.promptDisabled ?? []);
            if (enabled)
                disabled.delete(id);
            else
                disabled.add(id);
            return save({
                disabled: current.disabled,
                ...(current.order === undefined ? {} : { order: current.order }),
                ...(current.prompt === undefined ? {} : { prompt: current.prompt }),
                promptDisabled: [...disabled],
                ...(current.promptText === undefined ? {} : { promptText: current.promptText }),
            });
        },
        setText: (id, text) => {
            const block = byId.get(id);
            if (block === undefined)
                return { ok: false, error: 'unknown-section' };
            if (locked(id))
                return { ok: false, error: 'locked-section' };
            if (block.editable !== true)
                return { ok: false, error: 'not-editable' };
            const trimmed = text.trim();
            if (trimmed === '')
                return { ok: false, error: 'not-editable' };
            if (trimmed.length > 4000)
                return { ok: false, error: 'too-long' };
            const current = resolveModulesSettings(store.read('modules'));
            return save({
                disabled: current.disabled,
                ...(current.order === undefined ? {} : { order: current.order }),
                ...(current.prompt === undefined ? {} : { prompt: current.prompt }),
                ...(current.promptDisabled === undefined ? {} : { promptDisabled: current.promptDisabled }),
                promptText: { ...(current.promptText ?? {}), [id]: trimmed },
            });
        },
        resetText: (id) => {
            const block = byId.get(id);
            if (block === undefined)
                return { ok: false, error: 'unknown-section' };
            const current = resolveModulesSettings(store.read('modules'));
            const promptText = { ...(current.promptText ?? {}) };
            delete promptText[id];
            return save({
                disabled: current.disabled,
                ...(current.order === undefined ? {} : { order: current.order }),
                ...(current.prompt === undefined ? {} : { prompt: current.prompt }),
                ...(current.promptDisabled === undefined ? {} : { promptDisabled: current.promptDisabled }),
                ...(Object.keys(promptText).length === 0 ? {} : { promptText }),
            });
        },
        reset: (phase) => {
            if (phase !== 'system' && phase !== 'user')
                return { ok: false, error: 'bad-phase' };
            const current = resolveModulesSettings(store.read('modules'));
            const prompt = { ...(current.prompt ?? {}) };
            delete prompt[phase];
            return save({
                disabled: current.disabled,
                ...(current.order === undefined ? {} : { order: current.order }),
                ...(Object.keys(prompt).length === 0 ? {} : { prompt }),
                ...(current.promptDisabled === undefined ? {} : { promptDisabled: current.promptDisabled }),
                ...(current.promptText === undefined ? {} : { promptText: current.promptText }),
            });
        },
    };
}
