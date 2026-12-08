import type { EventPayload } from './types.js';
export type Listener = (payload: EventPayload) => void;
export interface EventBusOptions {
    onError?: (event: string, error: unknown) => void;
    onEmit?: (event: string, payload: EventPayload) => void;
}
export declare class EventBus {
    #private;
    constructor(options?: EventBusOptions);
    on(event: string, listener: Listener): () => void;
    emit(event: string, payload?: EventPayload): void;
    size(): number;
    clear(): void;
}
