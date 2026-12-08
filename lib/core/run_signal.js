import { AsyncLocalStorage } from 'node:async_hooks';
const storage = new AsyncLocalStorage();
export function withRunSignal(signal, work) {
    return storage.run(signal, work);
}
export function currentRunSignal() {
    return storage.getStore();
}
function abortReasonOf(signal) {
    return signal.reason ?? new Error('aborted');
}
export function throwIfAborted(signal = currentRunSignal()) {
    if (signal?.aborted === true)
        throw abortReasonOf(signal);
}
