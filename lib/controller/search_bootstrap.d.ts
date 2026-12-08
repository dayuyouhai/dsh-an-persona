export declare function scheduleInitialSync(vectors: {
    sync(): Promise<void>;
}, delayMs?: number): () => void;
