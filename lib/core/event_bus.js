export class EventBus {
    #listeners = new Map();
    #onError;
    #onEmit;
    constructor(options = {}) {
        this.#onError = options.onError;
        this.#onEmit = options.onEmit;
    }
    on(event, listener) {
        let set = this.#listeners.get(event);
        if (set === undefined) {
            set = new Set();
            this.#listeners.set(event, set);
        }
        set.add(listener);
        let disposed = false;
        return () => {
            if (disposed)
                return;
            disposed = true;
            const current = this.#listeners.get(event);
            current?.delete(listener);
            if (current !== undefined && current.size === 0)
                this.#listeners.delete(event);
        };
    }
    emit(event, payload = {}) {
        this.#onEmit?.(event, payload);
        const set = this.#listeners.get(event);
        if (set === undefined || set.size === 0)
            return;
        for (const listener of [...set]) {
            try {
                listener(payload);
            }
            catch (error) {
                this.#onError?.(event, error);
            }
        }
    }
    size() {
        let total = 0;
        for (const set of this.#listeners.values())
            total += set.size;
        return total;
    }
    clear() {
        this.#listeners.clear();
    }
}
