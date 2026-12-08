import { createPanelRegistry } from './panel/registry.js';
import { createRouteRegistry } from './routes/registry.js';
export function createKernelRegistries(modules, manifests) {
    const routes = createRouteRegistry({
        enabled: (owner) => owner === 'kernel' || modules.enabled(owner),
    });
    const panel = createPanelRegistry({ modules, routes });
    for (const manifest of manifests) {
        if (manifest.panel === undefined)
            continue;
        panel.register({
            id: `${manifest.id}.panel`,
            module: manifest.id,
            title: manifest.panel.title,
            order: manifest.panel.order ?? manifest.order,
        });
    }
    panel.freeze();
    return { routes, panel };
}
