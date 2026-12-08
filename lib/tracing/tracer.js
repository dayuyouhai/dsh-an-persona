import { randomUUID } from 'node:crypto';
export class Tracer {
    #ring = [];
    #level;
    #capacity;
    #dropped = 0;
    #total = 0;
    constructor(options) {
        this.#level = options.level;
        this.#capacity = Math.max(1, Math.floor(options.ringSize));
    }
    get level() {
        return this.#level;
    }
    begin(trigger, sessionId) {
        const draft = {
            id: `t-${randomUUID().slice(0, 8)}`,
            ts: new Date().toISOString(),
            trigger,
        };
        if (sessionId !== undefined)
            draft.sessionId = sessionId;
        return draft;
    }
    commit(draft) {
        this.#total += 1;
        if (this.#level === 'off')
            return undefined;
        const record = { ...draft };
        this.#ring.push(record);
        while (this.#ring.length > this.#capacity) {
            this.#ring.shift();
            this.#dropped += 1;
        }
        return record;
    }
    snapshot(limit = 50) {
        const bounded = Math.max(1, Math.min(this.#capacity, Math.floor(limit)));
        return this.#ring.slice(-bounded).reverse();
    }
    clear() {
        this.#ring.length = 0;
        this.#dropped = 0;
    }
    stats() {
        return {
            level: this.#level,
            size: this.#ring.length,
            capacity: this.#capacity,
            dropped: this.#dropped,
            total: this.#total,
        };
    }
}
