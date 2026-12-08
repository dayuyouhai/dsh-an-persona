import type { ModuleManifest, ModuleRegistry } from './contracts/module.js';
import type { PanelRegistry } from './contracts/panel.js';
import type { RouteRegistry } from './contracts/routes.js';
export interface KernelRegistries {
    routes: RouteRegistry;
    panel: PanelRegistry;
}
export declare function createKernelRegistries(modules: ModuleRegistry, manifests: readonly ModuleManifest[]): KernelRegistries;
