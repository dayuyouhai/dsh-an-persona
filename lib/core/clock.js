export const systemClock = {
    now: () => Date.now(),
};
export const systemTimer = {
    timeout(callback, delay) {
        const handle = setTimeout(callback, delay);
        return () => clearTimeout(handle);
    },
    interval(callback, delay) {
        const handle = setInterval(callback, delay);
        return () => clearInterval(handle);
    },
};
