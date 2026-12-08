export function createPortRegistry() {
    const ports = new Map();
    let frozen = false;
    const api = {
        register: (id, port) => {
            if (frozen)
                throw new Error(`port-registry-frozen: ${id}`);
            if (ports.has(id))
                throw new Error(`port-duplicate: ${id}`);
            ports.set(id, port);
        },
        get: (id) => {
            const port = ports.get(id);
            if (port === undefined)
                throw new Error(`port-unavailable: ${id}`);
            return port;
        },
        freeze: () => { frozen = true; },
    };
    return api;
}
