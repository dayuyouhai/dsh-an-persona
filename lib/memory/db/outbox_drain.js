import { drainOutbox } from './index_outbox.js';
const DRAIN_SYNC_ITEMS = 1;
const DRAIN_CHUNK_ITEMS = 3;
const DRAIN_BACKGROUND_MAX = 5_000;
const DRAINING = new WeakSet();
export function drainOutboxInBackground(handle, options = {}, layersHandle = handle) {
    if (DRAINING.has(handle))
        return;
    DRAINING.add(handle);
    const chunk = Math.max(1, Math.round(options.chunk ?? DRAIN_CHUNK_ITEMS));
    const max = Math.max(chunk, Math.round(options.max ?? DRAIN_BACKGROUND_MAX));
    let processed = 0;
    const finish = () => {
        DRAINING.delete(handle);
        options.onDone?.();
    };
    const tick = () => {
        let pending = 0;
        try {
            const result = drainOutbox(handle, chunk, layersHandle);
            processed += result.processed;
            pending = result.pending;
        }
        catch {
            finish();
            return;
        }
        if (pending > 0 && processed < max) {
            setImmediate(tick);
            return;
        }
        finish();
    };
    setImmediate(tick);
}
export function drainAfterWrite(handle, layersHandle = handle) {
    let pending = 0;
    try {
        pending = drainOutbox(handle, DRAIN_SYNC_ITEMS, layersHandle).pending;
    }
    catch {
        return;
    }
    if (pending > 0)
        drainOutboxInBackground(handle, {}, layersHandle);
}
