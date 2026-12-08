import type { PanelRegistry } from '../contracts/panel.js';
import type { ModuleRegistry } from '../contracts/module.js';
import type { RouteRegistry } from '../contracts/routes.js';
export interface PanelRegistryOptions {
    modules: ModuleRegistry;
    routes: RouteRegistry;
}
export declare function createPanelRegistry(options: PanelRegistryOptions): PanelRegistry;
