import { TYPING_KEYS } from './presets.js';
import { V6_CATALOG } from './persona_catalog_v6.js';
const TYPING_MAP = new Map(V6_CATALOG.typing.map((entry) => [entry.id, entry]));
export function typingIds(typing, key) {
    if (key === 'particle') {
        if (Array.isArray(typing.particle))
            return typing.particle;
        const legacy = typing.particle;
        return typeof legacy === 'string' && legacy !== '' ? [legacy] : [];
    }
    const id = typing[key];
    return typeof id === 'string' && id !== '' ? [id] : [];
}
export function typingLabels(typing) {
    const labels = [];
    for (const key of TYPING_KEYS) {
        for (const id of typingIds(typing, key)) {
            const entry = TYPING_MAP.get(id);
            if (entry !== undefined)
                labels.push(entry.label);
        }
    }
    return labels;
}
export function validateTypingSelections(typing) {
    for (const key of TYPING_KEYS) {
        const ids = typingIds(typing, key);
        if (key === 'particle' && ids.includes('t.particle.none') && ids.length > 1) {
            return 'exclusive:typing.particle';
        }
        for (const id of ids) {
            const entry = TYPING_MAP.get(id);
            if (entry === undefined)
                return `unknown-option:typing:${id}`;
            if (entry.family !== key)
                return `typing-family:${key}:${id}`;
        }
    }
    return null;
}
export function typingLines(typing) {
    const parts = [];
    for (const key of TYPING_KEYS) {
        const entries = typingIds(typing, key)
            .map((id) => TYPING_MAP.get(id))
            .filter((entry) => entry !== undefined);
        if (entries.length === 0)
            continue;
        if (key === 'particle' && entries.length > 1) {
            parts.push(`语气词混用：${entries.map((entry) => entry.label).join('、')}（一条消息最多两个）`);
            continue;
        }
        for (const entry of entries) {
            if (entry.family === 'emoji')
                parts.push(`${entry.label}（${entry.usage}）`);
            else
                parts.push(`${entry.label}（${entry.usage}；例：${entry.example}）`);
        }
    }
    return parts.length === 0 ? [] : [`【打字】${parts.join('；')}。`];
}
