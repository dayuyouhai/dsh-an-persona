import { type ModuleManifest, type ModuleRegistry, type ModuleSwitch } from './contracts/module.js';
export interface ModuleRegistryOptions {
    modules: readonly ModuleManifest[];
    settings: ModuleSwitch;
}
export declare function createModuleRegistry(options: ModuleRegistryOptions): ModuleRegistry;
