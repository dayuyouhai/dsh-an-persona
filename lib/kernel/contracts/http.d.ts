import type { ModuleId } from './module.js';
import type { PanelRegistry } from './panel.js';
import type { RouteRegistry } from './routes.js';
export interface KernelHttpDeps {
    routes?: RouteRegistry;
    panel?: PanelRegistry;
    moduleEnabled?: (id: ModuleId) => boolean;
}
