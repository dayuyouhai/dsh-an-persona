import type { Clock } from '../core/clock.js';
import type { ModuleId, ModuleManifest } from './contracts/module.js';
import type { PortsApi } from './contracts/ports.js';
export interface ModuleHost {
    setup<H>(id: ModuleId, create: () => H): H;
    start(context: {
        clock: Clock;
        ports: PortsApi;
    }): void;
    stop(): void;
}
export declare function createModuleHost(modules: readonly ModuleManifest[]): ModuleHost;
