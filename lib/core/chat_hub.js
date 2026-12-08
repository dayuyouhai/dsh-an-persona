export function createChatHub(onError) {
    const listeners = new Set();
    return {
        publish(message) {
            for (const listener of listeners) {
                try {
                    listener(message);
                }
                catch (error) {
                    onError?.(error instanceof Error ? error.message : String(error));
                }
            }
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        dispose() {
            listeners.clear();
        },
    };
}
