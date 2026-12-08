export const DEFAULT_FSM_CONFIG = {
    silenceMinutes: 6,
    exitAfterMinutes: 3,
};
export function transition(state, event, config = DEFAULT_FSM_CONFIG) {
    const move = (next, rule) => ({
        state: next,
        rule,
        changed: next !== state,
    });
    switch (event.type) {
        case 'mention':
            return state === 'active' ? move('active', 'mention-hold') : move('active', 'mention');
        case 'wake':
            return state === 'active' ? move('active', 'wake-hold') : move('active', 'wake');
        case 'reply':
            return state === 'active' ? move('active', 'reply-hold') : move('active', 'reply-promote');
        case 'silence': {
            const minutes = Number.isFinite(event.minutes) ? event.minutes : 0;
            if (state === 'active' && minutes >= config.silenceMinutes) {
                return move('idle', 'silence-timeout');
            }
            if (state === 'active' && minutes >= config.exitAfterMinutes) {
                return move('exiting', 'silence-threshold');
            }
            if (state === 'exiting')
                return move('idle', 'exit-confirmed');
            return move(state, 'silence-hold');
        }
        case 'reset':
            return move('idle', 'reset');
    }
}
export function canSpeak(state) {
    return state === 'active';
}
