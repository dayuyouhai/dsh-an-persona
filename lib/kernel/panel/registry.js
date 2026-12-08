function invalid(message) {
    throw new Error(`panel-registration: ${message}`);
}
export function createPanelRegistry(options) {
    const items = [];
    const ids = new Set();
    let frozen = false;
    const api = {
        register: (contribution) => {
            if (frozen)
                invalid(`late-registration:${contribution.id}`);
            if (contribution.id !== `${contribution.module}.panel`)
                invalid(`id:${contribution.id}`);
            if (ids.has(contribution.id))
                invalid(`duplicate:${contribution.id}`);
            if (options.modules.get(contribution.module) === undefined)
                invalid(`unknown-module:${contribution.module}`);
            ids.add(contribution.id);
            items.push(contribution);
        },
        freeze: () => {
            frozen = true;
        },
        frozen: () => frozen,
        all: () => [...items].sort((left, right) => left.order - right.order || left.id.localeCompare(right.id)),
        cards: () => api.all().map((item) => {
            const manifest = options.modules.get(item.module);
            return {
                ...item,
                status: manifest?.status ?? 'failed',
                ...(manifest?.reason === undefined ? {} : { reason: manifest.reason }),
                counts: {
                    prompts: manifest?.promptIds?.length ?? 0,
                    jobs: manifest?.jobIds?.length ?? 0,
                    routes: options.routes.countOf(item.module),
                },
            };
        }),
    };
    return api;
}
