import { createAtlasCacheFor } from '../atlas_cache.js';
import { createEarlyRoutes } from './early.js';
import { createReadRoutes } from './read.js';
import { createWriteRoutes } from './write.js';
export function createHttpRoutes(deps, registry) {
    if (registry.all().length > 0)
        return { dispose: () => { } };
    const atlasCache = createAtlasCacheFor(deps);
    const routes = [
        ...createEarlyRoutes(deps),
        ...createReadRoutes(deps, atlasCache),
        ...createWriteRoutes(deps),
    ];
    for (const route of routes)
        registry.register(route);
    registry.freeze();
    return { dispose: () => atlasCache.dispose() };
}
