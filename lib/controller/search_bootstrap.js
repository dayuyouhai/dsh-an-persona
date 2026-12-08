export function scheduleInitialSync(vectors, delayMs = 3000) {
    const timer = setTimeout(() => {
        void vectors.sync();
    }, delayMs);
    timer.unref?.();
    return () => clearTimeout(timer);
}
