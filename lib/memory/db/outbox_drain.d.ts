import type { DbHandle } from './connect.js';
export declare function drainOutboxInBackground(handle: DbHandle, options?: {
    chunk?: number;
    max?: number;
    onDone?: () => void;
}, layersHandle?: DbHandle): void;
export declare function drainAfterWrite(handle: DbHandle, layersHandle?: DbHandle): void;
