const OWNERS = ['persona', 'audit', 'memory', 'knowledge', 'tools', 'diary', 'ops', 'initiative', 'kernel'];
function invalid(message) {
    throw new Error(`route-registration: ${message}`);
}
function validMethod(method) {
    return method === 'GET' || method === 'POST' || method === '*';
}
function ownerOf(id) {
    return id.split('.', 1)[0] ?? '';
}
export function createRouteRegistry(options = {}) {
    const routes = [];
    const keys = new Set();
    let frozen = false;
    const enabled = (owner) => owner === 'kernel' || (options.enabled?.(owner) ?? true);
    const api = {
        register: (spec) => {
            if (frozen)
                invalid(`late-registration:${spec.id}`);
            if (!OWNERS.includes(spec.owner))
                invalid(`unknown-owner:${spec.owner}`);
            if (ownerOf(spec.id) !== spec.owner)
                invalid(`id-prefix:${spec.id}`);
            if (!validMethod(spec.method))
                invalid(`method:${spec.method}`);
            if (!spec.path.startsWith('/'))
                invalid(`path:${spec.path}`);
            if (spec.prefix !== true && spec.path.endsWith('/'))
                invalid(`trailing-slash:${spec.path}`);
            const key = `${spec.method} ${spec.path}${spec.prefix === true ? '*' : ''}`;
            if (keys.has(key))
                invalid(`duplicate:${key}`);
            keys.add(key);
            routes.push(spec);
        },
        freeze: () => {
            frozen = true;
        },
        frozen: () => frozen,
        match: (method, path) => {
            const normalized = method.toUpperCase();
            for (const route of routes) {
                if (route.method !== '*' && route.method !== normalized)
                    continue;
                const hit = route.prefix === true ? path.startsWith(route.path) : path === route.path;
                if (!hit)
                    continue;
                if (!enabled(route.owner))
                    continue;
                return route;
            }
            return undefined;
        },
        all: () => routes,
        countOf: (owner) => routes.filter((route) => route.owner === owner).length,
    };
    return api;
}
