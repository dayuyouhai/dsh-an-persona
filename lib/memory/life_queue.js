import { LIFE_QUEUE_LIMIT } from '../core/life.js';
export function appendInterrupt(state, cleaned, id, at) {
    if (state.lastInterruptMark === cleaned)
        return;
    if (state.queue.some((item) => item.text === cleaned)) {
        state.lastInterruptMark = cleaned;
        return;
    }
    const item = { id, text: cleaned, at, source: 'interrupt', attempts: 0 };
    state.queue = [...state.queue, item].slice(-LIFE_QUEUE_LIMIT);
    state.lastInterruptMark = cleaned;
}
export function removeQueueItem(state, id) {
    const next = state.queue.filter((item) => item.id !== id);
    if (next.length === state.queue.length)
        return false;
    state.queue = next;
    return true;
}
